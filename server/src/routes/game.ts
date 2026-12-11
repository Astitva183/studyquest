import { asc, eq } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import { availableProviders, hasProvider, withAI } from "../ai";
import { DEMO_SUBJECT } from "../ai/demoContent";
import { demoProvider } from "../ai/demo";
import { config } from "../config";
import { getDb } from "../db/client";
import { questions, users } from "../db/schema";
import { requireUser, uid } from "../lib/auth";
import { clock } from "../lib/clock";
import { HttpError, intParam, parse } from "../lib/http";
import { fileToText, upload } from "../lib/upload";
import { activeBattle, answer, castSpell, getBattle, retreat, startBattle, startQuestionTimer } from "../services/battle";
import { listCards, markSeen, setTough } from "../services/cards";
import { buyHint } from "../services/hints";
import { getUser, publicPlayer } from "../services/player";
import { getProfile } from "../services/profile";
import { findTopic, listQuests, loadMap, saveQuest } from "../services/quest";
import { getToday } from "../services/today";

export const gameRouter = Router();

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD").refine((s) => {
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}, "Use a valid calendar date");

// ---------- Quests ----------

/**
 * Create a quest. JSON or multipart (field `file`: PDF/.txt/.md).
 * { subject, examDate, notes?, demo? } — demo=true (or no notes and no AI key) builds the Cell Biology demo.
 */
gameRouter.post("/quests", requireUser, upload.single("file"), async (req, res) => {
  const body = parse(z.object({
    subject: z.string().trim().min(1).max(80).optional(),
    examDate: day,
    notes: z.string().max(200_000).optional().default(""),
    demo: z.union([z.boolean(), z.enum(["true", "false"]).transform((v) => v === "true")]).optional(),
  }), req.body);
  if (body.examDate < clock.today()) throw new HttpError(400, "The exam date can't be in the past.", "invalid_request");

  let notes = body.notes;
  if (req.file) {
    const extracted = (await fileToText(req.file)).trim();
    if (!extracted && !notes.trim() && body.demo !== true) {
      throw new HttpError(400, "That file had no readable text (scanned PDFs aren't supported yet). Paste your notes instead.", "empty_file");
    }
    notes = extracted ? `${notes}\n\n${extracted}` : notes;
  }
  notes = notes.replace(/\s+\n/g, "\n").trim().slice(0, config.ai.maxNotesChars);

  const db = getDb();
  const user = await getUser(db, uid(req));
  const useDemo = body.demo === true;
  if (!useDemo && !notes && !body.subject) {
    throw new HttpError(400, "Add your notes, upload a file, or at least name the subject.", "invalid_request");
  }
  const subject = body.subject ?? (useDemo ? DEMO_SUBJECT : "My Exam");
  const input = { subject, notes };
  const { result: plan, provider, fellBack } = useDemo
    ? { result: await demoProvider.generateQuest(input), provider: "demo" as const, fellBack: false }
    : await withAI(user.aiProvider, (p) => p.generateQuest(input));

  const exam = await saveQuest(db, user.id, provider === "demo" && !useDemo ? DEMO_SUBJECT : subject, body.examDate, plan);
  res.status(201).json({ provider, fellBack, demo: provider === "demo", map: await loadMap(db, user.id, exam.id) });
});

gameRouter.get("/quests", requireUser, async (req, res) => {
  res.json({ quests: await listQuests(getDb(), uid(req)) });
});

gameRouter.get("/map", requireUser, async (req, res) => {
  res.json(await loadMap(getDb(), uid(req)));
});

gameRouter.get("/today", requireUser, async (req, res) => {
  res.json(await getToday(getDb(), uid(req)));
});

// ---------- Topics & flashcards ----------

gameRouter.get("/topics/:id/cards", requireUser, async (req, res) => {
  res.json(await listCards(getDb(), uid(req), intParam(req, "id")));
});

gameRouter.post("/cards/:id/seen", requireUser, async (req, res) => {
  res.json(await markSeen(getDb(), uid(req), intParam(req, "id")));
});

gameRouter.post("/cards/:id/tough", requireUser, async (req, res) => {
  const { tough } = parse(z.object({ tough: z.boolean() }), req.body);
  res.json(await setTough(getDb(), uid(req), intParam(req, "id"), tough));
});

/** Ask the AI for more questions on a topic (keeps the battle pool fresh). */
gameRouter.post("/topics/:id/questions/generate", requireUser, async (req, res) => {
  const { count } = parse(z.object({ count: z.number().int().min(1).max(10).default(5) }), req.body ?? {});
  const db = getDb();
  const userId = uid(req);
  const { map, topic } = await findTopic(db, userId, intParam(req, "id"));
  if (topic.state === "locked") throw new HttpError(409, "That node is still locked.", "locked");
  const existing = await db.select({ p: questions.prompt }).from(questions).where(eq(questions.topicId, topic.id)).orderBy(asc(questions.id));
  const user = await getUser(db, userId);
  const { result, provider } = await withAI(user.aiProvider, (p) => p.generateQuestions({
    subject: map.exam.subject, topic: topic.name, summary: topic.summary, count, existing: existing.map((e) => e.p),
  }));
  const rows = result.length ? await db.insert(questions).values(result.map((q) => ({ ...q, topicId: topic.id }))).returning({ id: questions.id }) : [];
  res.status(201).json({ provider, added: rows.length });
});

// ---------- Battles ----------

gameRouter.post("/battles", requireUser, async (req, res) => {
  const body = parse(z.object({
    kind: z.enum(["boss", "redemption", "review", "final"]).default("boss"),
    topicId: z.number().int().positive().optional(),
  }), req.body);
  res.status(201).json(await startBattle(getDb(), uid(req), body.kind, body.topicId));
});

gameRouter.get("/battles/active", requireUser, async (req, res) => {
  res.json({ battle: await activeBattle(getDb(), uid(req)) });
});

gameRouter.get("/battles/:id", requireUser, async (req, res) => {
  res.json(await getBattle(getDb(), uid(req), intParam(req, "id")));
});

gameRouter.post("/battles/:id/answer", requireUser, async (req, res) => {
  const body = parse(z.object({ questionId: z.number().int().positive(), choice: z.number().int().min(0).max(3) }), req.body);
  res.json(await answer(getDb(), uid(req), intParam(req, "id"), body.questionId, body.choice));
});

gameRouter.post("/battles/:id/hint", requireUser, async (req, res) => {
  const body = parse(z.object({ message: z.string().trim().max(500).optional() }), req.body ?? {});
  res.json(await buyHint(getDb(), uid(req), intParam(req, "id"), body.message));
});

gameRouter.post("/battles/:id/timer", requireUser, async (req, res) => {
  res.json(await startQuestionTimer(getDb(), uid(req), intParam(req, "id")));
});

gameRouter.post("/battles/:id/spell", requireUser, async (req, res) => {
  const body = parse(z.object({ spell: z.enum(["scry", "banish", "shield", "double"]) }), req.body);
  res.json(await castSpell(getDb(), uid(req), intParam(req, "id"), body.spell));
});

gameRouter.post("/battles/:id/retreat", requireUser, async (req, res) => {
  res.json(await retreat(getDb(), uid(req), intParam(req, "id")));
});

// ---------- Profile & settings ----------

gameRouter.get("/profile", requireUser, async (req, res) => {
  res.json(await getProfile(getDb(), uid(req)));
});

gameRouter.get("/ai/providers", requireUser, async (req, res) => {
  const user = await getUser(getDb(), uid(req));
  const providers = availableProviders();
  const validUserChoice = user.aiProvider && hasProvider(user.aiProvider) ? user.aiProvider : null;
  const effectiveDefault = (config.ai.provider && hasProvider(config.ai.provider) ? config.ai.provider : null)
    ?? providers.find((p) => p.name !== "demo")?.name ?? "demo";
  res.json({ providers, selected: validUserChoice ?? effectiveDefault });
});

gameRouter.patch("/settings", requireUser, async (req, res) => {
  const body = parse(z.object({
    aiProvider: z.enum(["claude", "gemini", "deepseek", "demo"]).nullable().optional(),
    name: z.string().trim().min(1).max(40).optional(),
  }), req.body);
  if (body.aiProvider && !hasProvider(body.aiProvider)) {
    throw new HttpError(400, `${body.aiProvider} isn't configured on this server (no API key).`, "provider_unavailable");
  }
  const db = getDb();
  const [u] = await db.update(users).set({
    ...(body.aiProvider !== undefined ? { aiProvider: body.aiProvider } : {}),
    ...(body.name ? { name: body.name } : {}),
  }).where(eq(users.id, uid(req))).returning();
  res.json({ player: publicPlayer(u) });
});
