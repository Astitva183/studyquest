import { and, eq, sql } from "drizzle-orm";
import { TROPHIES, type TrophyKey } from "@sq/shared";
import type { DB } from "../db/client";
import { trophies, users, xpLedger } from "../db/schema";
import { levelProgress } from "../engine/rules";
import { clock } from "../lib/clock";
import { HttpError } from "../lib/http";

/** A db handle or a transaction (both expose the same query API). */
export type Tx = Pick<DB, "select" | "insert" | "update" | "delete" | "execute" | "$with" | "with">;

export async function getUser(db: Tx, userId: number) {
  const [u] = await db.select().from(users).where(eq(users.id, userId));
  if (!u) throw new HttpError(401, "Player not found. Please log in again.", "unauthenticated");
  return u;
}

/** Add (or spend, if negative) XP: writes the ledger and keeps users.xp in sync. Returns level change. */
export async function grantXp(
  db: Tx, userId: number, amount: number,
  reason: "answer" | "redemption" | "hint" | "daily_bonus" | "flashcard", ref?: string,
) {
  const before = (await getUser(db, userId)).xp;
  if (amount === 0) return { xp: before, levelBefore: levelProgress(before).level, levelAfter: levelProgress(before).level };
  const now = clock.now();
  await db.insert(xpLedger).values({ userId, amount, reason, ref, createdAt: now });
  const [u] = await db.update(users).set({ xp: sql`${users.xp} + ${amount}` }).where(eq(users.id, userId)).returning();
  return { xp: u.xp, levelBefore: levelProgress(before).level, levelAfter: levelProgress(u.xp).level };
}

/** Award a trophy once. Returns the trophy if it is new, otherwise null. */
export async function awardTrophy(db: Tx, userId: number, key: TrophyKey) {
  const rows = await db.insert(trophies).values({ userId, key, earnedAt: clock.now() }).onConflictDoNothing().returning();
  return rows.length ? { key, ...TROPHIES[key] } : null;
}

export async function listTrophies(db: Tx, userId: number) {
  const rows = await db.select().from(trophies).where(eq(trophies.userId, userId));
  const earned = new Map(rows.map((r) => [r.key, r.earnedAt]));
  return (Object.keys(TROPHIES) as TrophyKey[]).map((key) => ({
    key, ...TROPHIES[key], earned: earned.has(key), earnedAt: earned.get(key) ?? null,
  }));
}

export function publicPlayer(u: typeof users.$inferSelect) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    isGuest: u.isGuest,
    xp: u.xp,
    ...levelProgress(u.xp),
    dailyStreak: u.dailyStreak,
    bestDailyStreak: u.bestDailyStreak,
    bestCombo: u.bestCombo,
    aiProvider: u.aiProvider,
  };
}

export async function hasTrophy(db: Tx, userId: number, key: TrophyKey) {
  const [r] = await db.select({ id: trophies.id }).from(trophies).where(and(eq(trophies.userId, userId), eq(trophies.key, key)));
  return !!r;
}
