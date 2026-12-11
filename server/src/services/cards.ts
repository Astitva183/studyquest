import { and, asc, eq, isNotNull, sql } from "drizzle-orm";
import { cards } from "../db/schema";
import { cardXp } from "../engine/rules";
import { clock } from "../lib/clock";
import { HttpError } from "../lib/http";
import { grantXp, type Tx } from "./player";
import { findTopic } from "./quest";

export async function listCards(db: Tx, userId: number, topicId: number) {
  const { topic } = await findTopic(db, userId, topicId);
  if (topic.state === "locked") throw new HttpError(409, "That node is still locked.", "locked");
  const rows = await db.select().from(cards).where(eq(cards.topicId, topicId)).orderBy(asc(cards.id));
  return { topic: { id: topic.id, name: topic.name, summary: topic.summary, state: topic.state }, cards: rows };
}

async function findCard(db: Tx, userId: number, cardId: number) {
  const [c] = await db.select().from(cards).where(eq(cards.id, cardId));
  if (!c) throw new HttpError(404, "Card not found", "not_found");
  const { topic } = await findTopic(db, userId, c.topicId); // ownership + lock check
  if (topic.state === "locked") throw new HttpError(409, "That node is still locked.", "locked");
  return c;
}

/** First time a card is reviewed: +2 XP, up to 20 XP per topic. */
export async function markSeen(db: Tx, userId: number, cardId: number) {
  const c = await findCard(db, userId, cardId);
  if (c.seenAt) return { card: c, xpGained: 0 };
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(cards)
    .where(and(eq(cards.topicId, c.topicId), isNotNull(cards.seenAt)));
  const xp = cardXp(n * 2);
  const [card] = await db.update(cards).set({ seenAt: clock.now() }).where(eq(cards.id, cardId)).returning();
  const res = await grantXp(db, userId, xp, "flashcard", `card:${cardId}`);
  return { card, xpGained: xp, xp: res.xp };
}

export async function setTough(db: Tx, userId: number, cardId: number, tough: boolean) {
  await findCard(db, userId, cardId);
  const [card] = await db.update(cards).set({ tough }).where(eq(cards.id, cardId)).returning();
  return { card };
}
