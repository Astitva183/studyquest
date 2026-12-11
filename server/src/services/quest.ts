import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import type { DB } from "../db/client";
import { attempts, battles, cards, exams, questions, topics, worlds, xpLedger } from "../db/schema";
import { sanitizeSvg } from "../lib/svg";
import type { QuestPlan } from "../ai/schemas";
import { daysLeft, isWeak, levelFor, nodeState, readiness, recentAccuracy } from "../engine/rules";
import { clock } from "../lib/clock";
import { HttpError } from "../lib/http";
import { getUser, type Tx } from "./player";

/** Save an AI (or demo) quest plan as a new exam with its worlds, topics, cards and questions. */
export async function saveQuest(db: DB, userId: number, subject: string, examDate: string, plan: QuestPlan) {
  return db.transaction(async (tx) => {
    const [exam] = await tx.insert(exams).values({ userId, subject, examDate, createdAt: clock.now() }).returning();
    for (const [wi, w] of plan.worlds.entries()) {
      const [world] = await tx.insert(worlds).values({
        examId: exam.id, name: w.name, biome: w.biome, position: wi, unlockLevel: wi + 1,
      }).returning();
      for (const [ti, t] of w.topics.entries()) {
        const [topic] = await tx.insert(topics).values({
          worldId: world.id, name: t.name, summary: t.summary, position: ti,
        }).returning();
        if (t.cards.length) {
          await tx.insert(cards).values(t.cards.map((c) => ({
            topicId: topic.id, front: c.front, back: c.back, cue: c.cue,
            visualType: c.visual?.type ?? null,
            visualQuery: c.visual?.query.trim() || null,
            svg: c.visual?.type === "svg" ? sanitizeSvg(c.visual.svg) : null,
          })));
        }
        if (t.questions.length) await tx.insert(questions).values(t.questions.map((q) => ({ ...q, topicId: topic.id })));
      }
    }
    return exam;
  });
}

export async function activeExam(db: Tx, userId: number) {
  const [exam] = await db.select().from(exams).where(eq(exams.userId, userId)).orderBy(desc(exams.createdAt), desc(exams.id)).limit(1);
  if (!exam) throw new HttpError(404, "No quest yet. Create one first.", "no_quest");
  return exam;
}

/** Last N answers (newest first) per topic for this player. */
export async function recentResults(db: Tx, userId: number, topicIds: number[], n = 10) {
  const out = new Map<number, boolean[]>();
  if (topicIds.length === 0) return out;
  const ranked = db.$with("ranked").as(
    db.select({
      topicId: attempts.topicId,
      correct: attempts.correct,
      rn: sql<number>`row_number() over (partition by ${attempts.topicId} order by ${attempts.createdAt} desc, ${attempts.id} desc)`.as("rn"),
    }).from(attempts).where(and(eq(attempts.userId, userId), inArray(attempts.topicId, topicIds))),
  );
  const rows = await db.with(ranked).select().from(ranked).where(sql`${ranked.rn} <= ${n}`).orderBy(ranked.topicId, ranked.rn);
  for (const r of rows) {
    const list = out.get(r.topicId) ?? [];
    list.push(r.correct);
    out.set(r.topicId, list);
  }
  return out;
}

export type MapTopic = Awaited<ReturnType<typeof loadMap>>["worlds"][number]["topics"][number];

/**
 * The whole quest map with every node's state.
 * World open = player level ≥ its unlock level, or the previous world fully cleared.
 * Topic open = its world is open and the previous topic in the world is cleared.
 */
export async function loadMap(db: Tx, userId: number, examId?: number) {
  const user = await getUser(db, userId);
  const exam = examId
    ? (await db.select().from(exams).where(and(eq(exams.id, examId), eq(exams.userId, userId))))[0]
    : await activeExam(db, userId);
  if (!exam) throw new HttpError(404, "Quest not found", "not_found");

  const ws = await db.select().from(worlds).where(eq(worlds.examId, exam.id)).orderBy(asc(worlds.position));
  const ts = ws.length
    ? await db.select().from(topics).where(inArray(topics.worldId, ws.map((w) => w.id))).orderBy(asc(topics.position))
    : [];
  const topicIds = ts.map((t) => t.id);
  const recent = await recentResults(db, userId, topicIds);
  const counts = topicIds.length
    ? await db.select({
        topicId: questions.topicId,
        n: sql<number>`count(*)::int`,
      }).from(questions).where(inArray(questions.topicId, topicIds)).groupBy(questions.topicId)
    : [];
  const cardCounts = topicIds.length
    ? await db.select({ topicId: cards.topicId, n: sql<number>`count(*)::int`, seen: sql<number>`count(${cards.seenAt})::int` })
        .from(cards).where(inArray(cards.topicId, topicIds)).groupBy(cards.topicId)
    : [];
  const qCount = new Map(counts.map((c) => [c.topicId, c.n]));
  const cCount = new Map(cardCounts.map((c) => [c.topicId, c]));
  const [{ earnedXp }] = await db.select({
    earnedXp: sql<number>`coalesce(sum(${xpLedger.amount}) filter (where ${xpLedger.amount} > 0), 0)::int`,
  }).from(xpLedger).where(eq(xpLedger.userId, userId));
  // Spending XP on hints reduces spendable XP, but should never re-lock worlds the player already unlocked.
  const level = Math.max(levelFor(user.xp), levelFor(earnedXp));
  const now = clock.now();

  let prevWorldCleared = true;
  const outWorlds = ws.map((w, wi) => {
    const wTopics = ts.filter((t) => t.worldId === w.id);
    const alreadyPlayed = wTopics.some((t) => !!t.clearedAt || (recent.get(t.id)?.length ?? 0) > 0);
    const worldOpen = wi === 0 || level >= w.unlockLevel || prevWorldCleared || alreadyPlayed;
    let prevCleared = true;
    const nodes = wTopics.map((t) => {
      const results = recent.get(t.id) ?? [];
      const cleared = !!t.clearedAt;
      const open = worldOpen && prevCleared;
      const weak = isWeak(results);
      prevCleared = cleared;
      return {
        id: t.id,
        name: t.name,
        summary: t.summary,
        position: t.position,
        state: nodeState({ open, cleared, weak, attempted: results.length > 0 }),
        cleared,
        clearedAt: t.clearedAt,
        weak,
        accuracy: recentAccuracy(results),
        answered: results.length,
        questionCount: qCount.get(t.id) ?? 0,
        cardCount: cCount.get(t.id)?.n ?? 0,
        cardsSeen: cCount.get(t.id)?.seen ?? 0,
        reviewDue: !!(t.nextReviewAt && t.nextReviewAt <= now),
        nextReviewAt: t.nextReviewAt,
      };
    });
    const worldCleared = nodes.length > 0 && nodes.every((n) => n.cleared);
    const out = {
      id: w.id, name: w.name, biome: w.biome, position: w.position, unlockLevel: w.unlockLevel,
      open: worldOpen, cleared: worldCleared, topics: nodes,
    };
    prevWorldCleared = worldCleared;
    return out;
  });

  const allTopics = outWorlds.flatMap((w) => w.topics);
  const days = daysLeft(exam.examDate, clock.today());
  return {
    exam: { id: exam.id, subject: exam.subject, examDate: exam.examDate, daysLeft: days },
    readiness: readiness(allTopics.map((t) => ({ cleared: t.cleared, accuracy: t.accuracy }))),
    finalBossOpen: allTopics.length > 0 && (days <= 0 || allTopics.every((t) => t.cleared)),
    worlds: outWorlds,
  };
}

/** Find a topic in the player's active map (enforces ownership). */
export async function findTopic(db: Tx, userId: number, topicId: number) {
  const map = await loadMap(db, userId);
  const topic = map.worlds.flatMap((w) => w.topics).find((t) => t.id === topicId);
  if (!topic) throw new HttpError(404, "That topic isn't on your current map.", "not_found");
  return { map, topic };
}

export async function listQuests(db: Tx, userId: number) {
  return db.select().from(exams).where(eq(exams.userId, userId)).orderBy(desc(exams.createdAt), desc(exams.id));
}

/** Ownership check for battles. */
export async function findBattle(db: Tx, userId: number, battleId: number) {
  const [b] = await db.select().from(battles).where(and(eq(battles.id, battleId), eq(battles.userId, userId)));
  if (!b) throw new HttpError(404, "Battle not found", "not_found");
  return b;
}

/** Ownership check with a row lock inside a transaction so concurrent actions serialize cleanly. */
export async function findBattleForUpdate(db: Tx, userId: number, battleId: number) {
  const [b] = await db.select().from(battles).where(and(eq(battles.id, battleId), eq(battles.userId, userId))).for("update");
  if (!b) throw new HttpError(404, "Battle not found", "not_found");
  return b;
}
