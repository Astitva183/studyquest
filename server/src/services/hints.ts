import { and, eq } from "drizzle-orm";
import { RULES } from "@sq/shared";
import type { DB } from "../db/client";
import { battles, exams, hints, questions, topics } from "../db/schema";
import { demoProvider } from "../ai/demo";
import { withAI } from "../ai";
import { canAffordHint } from "../engine/rules";
import { HttpError } from "../lib/http";
import { getUser, grantXp } from "./player";
import { battleView } from "./battle";
import { findBattle } from "./quest";

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9₀-₉]+/g, " ").trim();

/**
 * True if the hint text contains the correct option (as whole words).
 * Quoting the question itself is fine, even when the question already contains the answer text.
 */
export function leaksAnswer(hint: string, answer: string, prompt = "") {
  const a = norm(answer);
  if (a.length < 2) return false;
  let h = ` ${norm(hint)} `;
  const p = norm(prompt);
  if (p) h = h.split(p).join(" ");
  return h.includes(` ${a} `);
}

/**
 * Buy the next hint tier for the current question: costs 20 XP, max 3 tiers, refused if you can't afford it.
 * The AI call happens outside the transaction; the charge and record happen together inside it.
 */
export async function buyHint(db: DB, userId: number, battleId: number, playerMessage?: string) {
  const b = await findBattle(db, userId, battleId);
  if (b.status !== "active") throw new HttpError(409, "This battle is already over.", "battle_over");
  const questionId = b.queue[0];
  const [q] = await db.select().from(questions).where(eq(questions.id, questionId));
  const [t] = await db.select().from(topics).where(eq(topics.id, q.topicId));
  const [exam] = await db.select().from(exams).where(eq(exams.id, b.examId));
  const used = await db.select().from(hints)
    .where(and(eq(hints.userId, userId), eq(hints.questionId, questionId), eq(hints.battleId, battleId))).orderBy(hints.tier);
  if (used.length >= RULES.HINT_TIERS) throw new HttpError(409, "You've used every hint for this question.", "no_hints_left");
  const user = await getUser(db, userId);
  if (!canAffordHint(user.xp)) {
    throw new HttpError(402, `A hint costs ${RULES.HINT_COST} XP. Earn a little more first!`, "not_enough_xp", { need: RULES.HINT_COST, have: user.xp });
  }

  const tier = used.length + 1;
  const input = {
    subject: exam.subject, topic: t.name, prompt: q.prompt, options: q.options, answerIndex: q.answerIndex,
    explanation: q.explanation, tier, previousHints: used.map((h) => h.text), playerMessage,
  };
  let { result: text, provider } = await withAI(user.aiProvider, (p) => p.hint(input));
  if (leaksAnswer(text, q.options[q.answerIndex], q.prompt)) {
    // Never hand over the answer: fall back to the rule-based hint for this tier.
    text = await demoProvider.hint(input);
    provider = "demo";
  }

  return db.transaction(async (tx) => {
    const again = await tx.select({ id: hints.id }).from(hints)
      .where(and(eq(hints.userId, userId), eq(hints.questionId, questionId), eq(hints.battleId, battleId), eq(hints.tier, tier)));
    if (again.length) throw new HttpError(409, "That hint was already bought.", "duplicate");
    const xp = await grantXp(tx, userId, -RULES.HINT_COST, "hint", `q:${questionId}`);
    await tx.insert(hints).values({ userId, questionId, battleId, tier, cost: RULES.HINT_COST, provider, text });
    const [nb] = await tx.update(battles).set({ hinted: [...new Set([...b.hinted, questionId])] })
      .where(eq(battles.id, battleId)).returning();
    return { hint: { tier, text, provider, cost: RULES.HINT_COST }, xp: xp.xp, battle: await battleView(tx, userId, nb) };
  });
}
