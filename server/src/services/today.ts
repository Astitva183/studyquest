import { and, eq, gte } from "drizzle-orm";
import { RULES } from "@sq/shared";
import { battles, dailyQuests, users } from "../db/schema";
import { dailyGoal } from "../engine/rules";
import { clock, shiftLocalDays, toDay } from "../lib/clock";
import { awardTrophy, getUser, grantXp, type Tx } from "./player";
import { loadMap } from "./quest";

type QuestMap = Awaited<ReturnType<typeof loadMap>>;

function yesterday() {
  return toDay(shiftLocalDays(clock.now(), -1));
}

/**
 * Today's quest list. Created the first time the player opens the app on a new day
 * ("recomputed nightly" without a cron job): daily_goal = ceil(topics_left ÷ days_left),
 * weak topics first, then the next uncleared topics in syllabus order.
 */
async function ensureDailyQuest(db: Tx, userId: number, map: QuestMap) {
  const day = clock.today();
  const find = () => db.select().from(dailyQuests)
    .where(and(eq(dailyQuests.userId, userId), eq(dailyQuests.examId, map.exam.id), eq(dailyQuests.day, day)));
  const [existing] = await find();
  if (existing) return existing;

  const all = map.worlds.flatMap((w) => w.topics);
  const uncleared = all.filter((t) => !t.cleared);
  // Topics already cleared today still count toward today's goal (the list may be built after a win).
  const clearedToday = all.filter((t) => t.clearedAt && toDay(t.clearedAt) === day);
  const goal = dailyGoal(uncleared.length + clearedToday.length, map.exam.daysLeft);
  const weakIds = all.filter((t) => t.weak).map((t) => t.id);
  const clearedIds = clearedToday.map((t) => t.id);
  const upcomingIds = uncleared.filter((t) => !t.weak).map((t) => t.id);
  const topicIds = [...new Set([...weakIds, ...clearedIds, ...upcomingIds])]
    .slice(0, Math.max(goal, weakIds.length + clearedIds.filter((id) => !weakIds.includes(id)).length));

  await db.insert(dailyQuests).values({ userId, examId: map.exam.id, day, goal, topicIds }).onConflictDoNothing();
  const [row] = await find();
  return row;
}

/** Topic ids with a battle won today. */
async function wonToday(db: Tx, userId: number, examId: number) {
  const since = new Date(clock.now().getTime() - 36 * 3_600_000);
  const rows = await db.select({ topicId: battles.topicId, endedAt: battles.endedAt }).from(battles).where(and(
    eq(battles.userId, userId), eq(battles.examId, examId), eq(battles.status, "won"), gte(battles.endedAt, since),
  ));
  const today = clock.today();
  return new Set(rows.filter((r) => r.endedAt && r.topicId && toDay(r.endedAt) === today).map((r) => r.topicId!));
}

/** The daily streak only counts if the last finished day was today or yesterday. */
async function effectiveStreak(db: Tx, userId: number) {
  const u = await getUser(db, userId);
  if (u.dailyStreak > 0 && u.lastDailyDone !== clock.today() && u.lastDailyDone !== yesterday()) {
    await db.update(users).set({ dailyStreak: 0 }).where(eq(users.id, userId));
    return 0;
  }
  return u.dailyStreak;
}

export async function getToday(db: Tx, userId: number) {
  const map = await loadMap(db, userId);
  const dq = await ensureDailyQuest(db, userId, map);
  const won = await wonToday(db, userId, map.exam.id);
  const all = map.worlds.flatMap((w) => w.topics);
  const byId = new Map(all.map((t) => [t.id, t]));
  const items = dq.topicIds.filter((id) => byId.has(id)).map((id) => {
    const t = byId.get(id)!;
    return { topicId: id, name: t.name, state: t.state, kind: t.weak ? "redemption" as const : "boss" as const, done: won.has(id) && !t.weak };
  });
  return {
    exam: map.exam,
    readiness: map.readiness,
    finalBossOpen: map.finalBossOpen,
    topicsLeft: all.filter((t) => !t.cleared).length,
    dailyQuest: { day: dq.day, goal: dq.goal, items, completed: dq.completed, bonus: RULES.DAILY_BONUS },
    redemptions: all.filter((t) => t.weak).map((t) => ({ topicId: t.id, name: t.name, accuracy: t.accuracy })),
    reviews: all.filter((t) => t.reviewDue && !t.weak).map((t) => ({ topicId: t.id, name: t.name })),
    dailyStreak: await effectiveStreak(db, userId),
  };
}

/** After a won battle: if every daily item is done, pay the bonus once and extend the daily streak. */
export async function checkDailyCompletion(db: Tx, userId: number) {
  const today = await getToday(db, userId);
  const dq = today.dailyQuest;
  if (dq.completed || dq.items.length === 0 || !dq.items.every((i) => i.done)) return null;

  const updated = await db.update(dailyQuests).set({ completed: true })
    .where(and(eq(dailyQuests.userId, userId), eq(dailyQuests.examId, today.exam.id), eq(dailyQuests.day, dq.day), eq(dailyQuests.completed, false)))
    .returning();
  if (updated.length === 0) return null;

  const u = await getUser(db, userId);
  const streak = u.lastDailyDone === yesterday() ? u.dailyStreak + 1 : u.lastDailyDone === clock.today() ? u.dailyStreak : 1;
  await db.update(users).set({
    dailyStreak: streak, bestDailyStreak: Math.max(u.bestDailyStreak, streak), lastDailyDone: clock.today(),
  }).where(eq(users.id, userId));
  const xp = await grantXp(db, userId, RULES.DAILY_BONUS, "daily_bonus", dq.day);
  const trophy = streak >= 7 ? await awardTrophy(db, userId, "streak_7") : null;
  return { bonus: RULES.DAILY_BONUS, dailyStreak: streak, xp, trophies: trophy ? [trophy] : [] };
}
