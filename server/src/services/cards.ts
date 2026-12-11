import { and, asc, eq, isNotNull, isNull, ne, sql } from "drizzle-orm";
import { config } from "../config";
import type { DB } from "../db/client";
import { cards, users } from "../db/schema";
import { cardXp, levelProgress } from "../engine/rules";
import { clock } from "../lib/clock";
import { HttpError } from "../lib/http";
import { findImage } from "./images";
import { grantXp, type Tx } from "./player";
import { findTopic } from "./quest";

export async function listCards(db: Tx, userId: number, topicId: number) {
  const { topic } = await findTopic(db, userId, topicId);
  if (topic.state === "locked") throw new HttpError(409, "That node is still locked.", "locked");
  const rows = await db.select().from(cards).where(eq(cards.topicId, topicId)).orderBy(asc(cards.id));
  await resolvePictures(db, rows);
  return { topic: { id: topic.id, name: topic.name, summary: topic.summary, state: topic.state }, cards: rows.map(publicCard) };
}

type CardRow = typeof cards.$inferSelect;

/** What the client gets: the card plus one ready-to-show picture (a found image or the AI's drawing), or none. */
export function publicCard(c: CardRow) {
  const { svg, image, visualType, visualQuery, imageCheckedAt, ...rest } = c;
  const visual = svg && (visualType === "svg" || !image)
    ? { kind: "svg" as const, svg }
    : image ? { kind: "image" as const, ...image } : null;
  return { ...rest, visual };
}

/**
 * Look up pictures for cards that haven't had one tried yet, and save what's found.
 * Runs once per card: the first time its topic's deck is opened. Lookups that fail on the
 * network are left untried so they run again next time; the deck never waits more than one timeout.
 */
export async function resolvePictures(db: Tx, rows: CardRow[]) {
  if (!config.images.enabled) return;
  const todo = rows.filter((c) => !c.imageCheckedAt && !(c.visualType === "svg" && c.svg));
  await Promise.all(todo.map(async (c) => {
    try {
      const image = await findImage(c.visualQuery || c.front, c.visualType === "photo" ? "photo" : "diagram");
      const [u] = await db.update(cards).set({ image, imageCheckedAt: clock.now() }).where(eq(cards.id, c.id)).returning();
      Object.assign(c, u);
    } catch { /* offline or rate-limited: keep the emoji for now and try again on the next visit */ }
  }));
}

async function findCard(db: Tx, userId: number, cardId: number) {
  const [c] = await db.select().from(cards).where(eq(cards.id, cardId));
  if (!c) throw new HttpError(404, "Card not found", "not_found");
  const { topic } = await findTopic(db, userId, c.topicId); // ownership + lock check
  if (topic.state === "locked") throw new HttpError(409, "That node is still locked.", "locked");
  return c;
}

/** First time a card is reviewed: +2 XP, up to 20 XP per topic. */
export async function markSeen(db: DB, userId: number, cardId: number) {
  return db.transaction(async (tx) => {
    // Serialize per player so rapid multi-card flips cannot race past the per-topic XP cap.
    await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for("update");
    const c = await findCard(tx, userId, cardId);
    if (c.seenAt) return { card: publicCard(c), xpGained: 0, levelUp: null };
    const updated = await tx.update(cards).set({ seenAt: clock.now() })
      .where(and(eq(cards.id, cardId), isNull(cards.seenAt)))
      .returning();
    if (updated.length === 0) {
      const [latest] = await tx.select().from(cards).where(eq(cards.id, cardId));
      return { card: publicCard(latest ?? c), xpGained: 0, levelUp: null };
    }
    const [{ n }] = await tx.select({ n: sql<number>`count(*)::int` }).from(cards)
      .where(and(eq(cards.topicId, c.topicId), isNotNull(cards.seenAt), ne(cards.id, cardId)));
    const xp = cardXp(n * 2);
    const res = await grantXp(tx, userId, xp, "flashcard", `card:${cardId}`);
    const levelUp = res.levelAfter > res.levelBefore
      ? { from: res.levelBefore, to: res.levelAfter, rank: levelProgress(res.xp).rank }
      : null;
    return { card: publicCard(updated[0]), xpGained: xp, xp: res.xp, levelUp };
  });
}

export async function setTough(db: Tx, userId: number, cardId: number, tough: boolean) {
  await findCard(db, userId, cardId);
  const [card] = await db.update(cards).set({ tough }).where(eq(cards.id, cardId)).returning();
  return { card: publicCard(card) };
}
