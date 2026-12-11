import { and, eq, gte, sql } from "drizzle-orm";
import { attempts, xpLedger } from "../db/schema";
import { clock, toDay } from "../lib/clock";
import { getUser, listTrophies, publicPlayer, type Tx } from "./player";
import { loadMap } from "./quest";

export async function getProfile(db: Tx, userId: number) {
  const user = await getUser(db, userId);
  const [totals] = await db.select({
    answered: sql<number>`count(*)::int`,
    correct: sql<number>`count(*) filter (where ${attempts.correct})::int`,
  }).from(attempts).where(eq(attempts.userId, userId));

  const since = new Date(clock.now().getTime() - 13 * 86_400_000);
  since.setHours(0, 0, 0, 0);
  const ledger = await db.select({ amount: xpLedger.amount, at: xpLedger.createdAt }).from(xpLedger)
    .where(and(eq(xpLedger.userId, userId), gte(xpLedger.createdAt, since)));
  const days: { day: string; xp: number }[] = [];
  for (let i = 13; i >= 0; i--) days.push({ day: toDay(new Date(clock.now().getTime() - i * 86_400_000)), xp: 0 });
  for (const l of ledger) {
    const d = days.find((x) => x.day === toDay(l.at));
    if (d && l.amount > 0) d.xp += l.amount;
  }

  let topics: { id: number; name: string; world: string; state: string; accuracy: number | null; answered: number }[] = [];
  try {
    const map = await loadMap(db, userId);
    topics = map.worlds.flatMap((w) => w.topics.map((t) => ({
      id: t.id, name: t.name, world: w.name, state: t.state, accuracy: t.accuracy, answered: t.answered,
    })));
  } catch {
    // no quest yet: profile still works
  }

  return {
    player: publicPlayer(user),
    totals: { ...totals, accuracy: totals.answered ? totals.correct / totals.answered : null },
    xpByDay: days,
    topics,
    trophies: await listTrophies(db, userId),
  };
}
