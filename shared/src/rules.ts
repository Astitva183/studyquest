/**
 * StudyQuest game rules — the single place to tune numbers.
 * Slide 13 of the pitch deck: xp = 10 × difficulty × streak_bonus, weak = accuracy < 60% over last 10,
 * daily_goal = topics_left ÷ days_left, hint = −20 XP, level = every 500 XP.
 */
export const RULES = {
  /** XP per difficulty point before the streak bonus. */
  BASE_XP: 10,
  /** Streak bonus grows by this much per correct answer in a row… */
  STREAK_STEP: 0.1,
  /** …up to this multiplier. */
  STREAK_MAX: 2,
  /** Redemption rounds (weak topics) pay this multiplier. */
  REDEMPTION_MULT: 1.5,
  /** A topic is weak when accuracy over the last WEAK_WINDOW answers is below WEAK_THRESHOLD. */
  WEAK_WINDOW: 10,
  WEAK_THRESHOLD: 0.6,
  /** Minimum answers before a topic can be called weak (avoids "1 miss = weak"). */
  WEAK_MIN_ATTEMPTS: 3,
  /** Each hint tier costs this much XP; there are HINT_TIERS tiers per question. */
  HINT_COST: 20,
  HINT_TIERS: 3,
  /** One level every LEVEL_XP total XP. */
  LEVEL_XP: 500,
  /** Boss HP by battle kind; correct answers deal damage equal to the XP they earn.
   *  HP is lowered for a battle whose question pool could not reach it (see engine/battleHp). */
  HP: { boss: 100, redemption: 80, review: 50, final: 200 },
  /** Max share of the battle's no-streak XP that the boss HP may need (keeps every fight winnable). */
  HP_FAIRNESS: 0.65,
  /** Questions per normal battle and per redemption / review round. */
  BATTLE_QUESTIONS: 8,
  REDEMPTION_QUESTIONS: 5,
  REVIEW_QUESTIONS: 4,
  FINAL_QUESTIONS: 15,
  /** Flashcards: XP per new card reviewed, capped per topic. */
  CARD_XP: 2,
  CARD_XP_CAP: 20,
  /** Bonus for finishing all of today's quests. */
  DAILY_BONUS: 50,
  /** Spaced review: a cleared topic comes back after these many days. */
  REVIEW_DAYS: [1, 3, 7],

  // ---- Battle feel ----
  /** Hearts per fight. A wrong answer lets the boss strike and costs one; at 0 you fall (XP earned is kept). */
  HEARTS: { boss: 3, redemption: 3, review: 3, final: 5 },
  /** Below this share of max HP the boss enrages once: the remaining questions go hardest first. */
  ENRAGE_AT: 0.5,
  /** Answering inside the crit window deals CRIT_MULT damage (XP is unchanged). */
  CRIT_MULT: 1.5,
  /** Crit window = base + per difficulty + reading time for the question and options, capped. */
  CRIT_BASE_MS: 6000,
  CRIT_PER_DIFFICULTY_MS: 2500,
  CRIT_PER_CHAR_MS: 35,
  CRIT_MAX_MS: 30000,
  /** Mana: earned in battle, spent on spells. */
  MANA_START: 1,
  MANA_MAX: 6,
  MANA_PER_HIT: 1,
  MANA_CRIT_BONUS: 1,
  /** Double strike multiplies the next hit's damage. */
  DOUBLE_MULT: 2,
} as const;

export const SPELLS = {
  scry: { name: "Scry", cost: 1, desc: "See the flashcard this question is about." },
  banish: { name: "Banish", cost: 2, desc: "Remove two wrong answers." },
  shield: { name: "Shield", cost: 2, desc: "Block the boss's next strike." },
  double: { name: "Double strike", cost: 3, desc: "Your next hit deals double damage." },
} as const;
export type SpellKey = keyof typeof SPELLS;

export const RANKS = [
  { level: 1, title: "Novice" },
  { level: 3, title: "Apprentice" },
  { level: 5, title: "Scholar" },
  { level: 8, title: "Sage" },
  { level: 12, title: "Archmage" },
] as const;

export const TROPHIES = {
  first_blood: { name: "First Blood", desc: "Answer your first question correctly." },
  combo_10: { name: "Unbroken", desc: "Reach a 10× answer combo." },
  first_boss: { name: "Giant Slayer", desc: "Defeat your first topic boss." },
  redeemer: { name: "Redeemer", desc: "Lift the weak mark from a topic." },
  streak_7: { name: "Seven Suns", desc: "Finish your daily quests 7 days in a row." },
  scholar: { name: "Scholar", desc: "Reach level 5." },
  exam_ready: { name: "Exam Ready", desc: "Clear every topic before the exam." },
} as const;

export type TrophyKey = keyof typeof TROPHIES;
export type BattleKind = "boss" | "redemption" | "review" | "final";
export type BattleStatus = "active" | "won" | "retreated" | "fallen";
export type NodeState = "locked" | "open" | "in_progress" | "weak" | "cleared";
export type ProviderName = "claude" | "gemini" | "deepseek" | "demo";
