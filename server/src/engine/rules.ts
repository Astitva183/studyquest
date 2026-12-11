/**
 * The XP engine: pure functions, no database. Everything the game decides lives here
 * so it can be unit-tested and tuned in one place (numbers come from shared/rules.ts).
 */
import { RANKS, RULES, type NodeState } from "@sq/shared";

/** Streak bonus for an answer, given how many correct answers came right before it in a row. */
export function streakBonus(priorStreak: number): number {
  const bonus = 1 + RULES.STREAK_STEP * Math.max(0, priorStreak);
  return Math.min(RULES.STREAK_MAX, Math.round(bonus * 100) / 100);
}

/** xp = 10 × difficulty × streak_bonus (× 1.5 in a redemption round). */
export function answerXp(opts: { difficulty: number; priorStreak: number; redemption?: boolean }): number {
  const difficulty = Math.min(3, Math.max(1, Math.round(opts.difficulty)));
  const mult = opts.redemption ? RULES.REDEMPTION_MULT : 1;
  return Math.round(RULES.BASE_XP * difficulty * streakBonus(opts.priorStreak) * mult);
}

/**
 * Combo after an answer. Wrong resets to 0. A correct answer after a hint holds the combo
 * (you keep it, but it does not grow), so hints can't be used to farm streak bonuses.
 */
export function nextCombo(combo: number, correct: boolean, hinted: boolean): number {
  if (!correct) return 0;
  return hinted ? combo : combo + 1;
}

/** Accuracy over the most recent answers (newest first). null when there are none. */
export function recentAccuracy(recentNewestFirst: boolean[]): number | null {
  const window = recentNewestFirst.slice(0, RULES.WEAK_WINDOW);
  if (window.length === 0) return null;
  return window.filter(Boolean).length / window.length;
}

/** weak = accuracy < 60% over the last 10 answers (needs a few answers first). */
export function isWeak(recentNewestFirst: boolean[]): boolean {
  const window = recentNewestFirst.slice(0, RULES.WEAK_WINDOW);
  if (window.length < RULES.WEAK_MIN_ATTEMPTS) return false;
  return (recentAccuracy(window) ?? 1) < RULES.WEAK_THRESHOLD;
}

/** Whole days from `today` to `examDay` (both YYYY-MM-DD). Negative after the exam. */
export function daysLeft(examDay: string, today: string): number {
  const a = Date.UTC(...ymd(today));
  const b = Date.UTC(...ymd(examDay));
  return Math.round((b - a) / 86_400_000);
}

function ymd(s: string): [number, number, number] {
  const [y, m, d] = s.split("-").map(Number);
  if (!y || !m || !d) throw new Error(`Bad date: ${s}`);
  return [y, m - 1, d];
}

/** daily_goal = topics_left ÷ days_left, rounded up. On/after exam day everything left is due. */
export function dailyGoal(topicsLeft: number, days: number): number {
  if (topicsLeft <= 0) return 0;
  if (days <= 1) return topicsLeft;
  return Math.ceil(topicsLeft / days);
}

/** level = every 500 XP, starting at level 1. */
export function levelFor(xp: number): number {
  return Math.floor(Math.max(0, xp) / RULES.LEVEL_XP) + 1;
}

export function levelProgress(xp: number) {
  const level = levelFor(xp);
  const into = Math.max(0, xp) - (level - 1) * RULES.LEVEL_XP;
  return { level, into, needed: RULES.LEVEL_XP, rank: rankFor(level) };
}

export function rankFor(level: number): string {
  let title: string = RANKS[0].title;
  for (const r of RANKS) if (level >= r.level) title = r.title;
  return title;
}

export function canAffordHint(xp: number): boolean {
  return xp >= RULES.HINT_COST;
}

/** Boss HP after a hit. Damage equals the XP the answer earned. */
export function applyDamage(hp: number, damage: number): number {
  return Math.max(0, hp - Math.max(0, damage));
}

/** When the next spaced review is due after passing `stage` reviews (null = no more reviews). */
export function nextReviewAt(from: Date, stage: number): Date | null {
  const days = RULES.REVIEW_DAYS[stage];
  if (days === undefined) return null;
  return new Date(from.getTime() + days * 86_400_000);
}

/** Flashcard XP for one newly-seen card, given how much flashcard XP the topic has already paid. */
export function cardXp(alreadyEarnedForTopic: number): number {
  return Math.max(0, Math.min(RULES.CARD_XP, RULES.CARD_XP_CAP - alreadyEarnedForTopic));
}

/**
 * Map state of a node.
 * open = reachable; cleared = boss defeated; weak overrides cleared/in-progress so it stands out.
 */
export function nodeState(n: { open: boolean; cleared: boolean; weak: boolean; attempted: boolean }): NodeState {
  if (!n.open && !n.cleared) return "locked";
  if (n.weak) return "weak";
  if (n.cleared) return "cleared";
  return n.attempted ? "in_progress" : "open";
}

/** Exam readiness %: cleared topics weighted by their recent accuracy. */
export function readiness(topicStats: { cleared: boolean; accuracy: number | null }[]): number {
  if (topicStats.length === 0) return 0;
  const sum = topicStats.reduce((s, t) => s + (t.cleared ? (t.accuracy ?? 1) : 0), 0);
  return Math.round((sum / topicStats.length) * 100);
}

/**
 * Build a battle's question order: tough/weak-related questions first, then the rest, capped at `count`.
 * Pure: the caller passes a shuffled list and the ids to prioritise.
 */
export function orderQuestions(shuffledIds: number[], priorityIds: Set<number>, count: number): number[] {
  const first = shuffledIds.filter((id) => priorityIds.has(id));
  const rest = shuffledIds.filter((id) => !priorityIds.has(id));
  return [...first, ...rest].slice(0, count);
}

/** Boss HP: the kind's HP, lowered if the queued questions couldn't reasonably deal that much damage. */
export function battleHp(kind: keyof typeof RULES.HP, difficulties: number[], redemption = false): number {
  const mult = redemption ? RULES.REDEMPTION_MULT : 1;
  const reachable = difficulties.reduce((s, d) => s + RULES.BASE_XP * Math.min(3, Math.max(1, d)) * mult, 0);
  return Math.max(10, Math.min(RULES.HP[kind], Math.round(reachable * RULES.HP_FAIRNESS)));
}
