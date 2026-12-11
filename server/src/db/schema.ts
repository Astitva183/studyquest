import { sql } from "drizzle-orm";
import {
  boolean, date, index, integer, jsonb, pgTable, serial, text, timestamp, uniqueIndex,
} from "drizzle-orm/pg-core";

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

/** A player. Guests have no email/password. `xp` is a cache of SUM(xp_ledger.amount). */
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").unique(),
  passwordHash: text("password_hash"),
  isGuest: boolean("is_guest").notNull().default(false),
  xp: integer("xp").notNull().default(0),
  bestCombo: integer("best_combo").notNull().default(0),
  dailyStreak: integer("daily_streak").notNull().default(0),
  bestDailyStreak: integer("best_daily_streak").notNull().default(0),
  lastDailyDone: date("last_daily_done"),
  aiProvider: text("ai_provider"),
  createdAt: createdAt(),
});

/** The final boss: one exam per quest. The newest exam is the active quest. */
export const exams = pgTable("exams", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  subject: text("subject").notNull(),
  examDate: date("exam_date").notNull(),
  createdAt: createdAt(),
}, (t) => [index("exams_user_idx").on(t.userId)]);

/** A region on the map (a unit of the syllabus). */
export const worlds = pgTable("worlds", {
  id: serial("id").primaryKey(),
  examId: integer("exam_id").notNull().references(() => exams.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  biome: text("biome").notNull().default("forest"),
  position: integer("position").notNull(),
  unlockLevel: integer("unlock_level").notNull().default(1),
}, (t) => [index("worlds_exam_idx").on(t.examId)]);

/** A skill node on the trail. Each has a boss. */
export const topics = pgTable("topics", {
  id: serial("id").primaryKey(),
  worldId: integer("world_id").notNull().references(() => worlds.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  summary: text("summary").notNull().default(""),
  position: integer("position").notNull(),
  clearedAt: timestamp("cleared_at", { withTimezone: true }),
  /** How many spaced reviews have been passed (0..REVIEW_DAYS.length). */
  reviewStage: integer("review_stage").notNull().default(0),
  nextReviewAt: timestamp("next_review_at", { withTimezone: true }),
}, (t) => [index("topics_world_idx").on(t.worldId)]);

export const cards = pgTable("cards", {
  id: serial("id").primaryKey(),
  topicId: integer("topic_id").notNull().references(() => topics.id, { onDelete: "cascade" }),
  front: text("front").notNull(),
  back: text("back").notNull(),
  cue: text("cue").notNull().default("📜"),
  tough: boolean("tough").notNull().default(false),
  seenAt: timestamp("seen_at", { withTimezone: true }),
  /** Picture cue planned by the AI: look up a "diagram" or "photo" with `visualQuery`, or draw it ("svg"). */
  visualType: text("visual_type").$type<"diagram" | "photo" | "svg">(),
  visualQuery: text("visual_query"),
  /** AI-drawn diagram, already sanitized. Shown as an <img>, never inlined. */
  svg: text("svg"),
  /** The picture found for `visualQuery` (Wikimedia Commons, Unsplash or Pexels), with its credit. */
  image: jsonb("image").$type<CardImage>(),
  /** When the lookup ran; null = not tried yet. */
  imageCheckedAt: timestamp("image_checked_at", { withTimezone: true }),
}, (t) => [index("cards_topic_idx").on(t.topicId)]);

export type BattleEffects = {
  shield?: boolean; double?: boolean; banished?: { questionId: number; options: number[] };
  /** The question whose crit timer the client already started (each question's timer starts once). */
  shown?: number;
};

export type CardImage = {
  url: string;
  source: "wikimedia" | "unsplash" | "pexels";
  /** Page to credit/link to (file page or photographer page). */
  link: string;
  title?: string;
  author?: string;
  license?: string;
};

export const questions = pgTable("questions", {
  id: serial("id").primaryKey(),
  topicId: integer("topic_id").notNull().references(() => topics.id, { onDelete: "cascade" }),
  prompt: text("prompt").notNull(),
  options: jsonb("options").$type<string[]>().notNull(),
  answerIndex: integer("answer_index").notNull(),
  difficulty: integer("difficulty").notNull().default(1),
  explanation: text("explanation").notNull().default(""),
}, (t) => [index("questions_topic_idx").on(t.topicId)]);

/** One fight. `queue` holds the question ids still to come (missed ones are pushed to the back). */
export const battles = pgTable("battles", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  topicId: integer("topic_id").references(() => topics.id, { onDelete: "cascade" }),
  examId: integer("exam_id").notNull().references(() => exams.id, { onDelete: "cascade" }),
  kind: text("kind").$type<"boss" | "redemption" | "review" | "final">().notNull(),
  hp: integer("hp").notNull(),
  maxHp: integer("max_hp").notNull(),
  combo: integer("combo").notNull().default(0),
  queue: jsonb("queue").$type<number[]>().notNull(),
  /** Missed questions are re-queued once; this remembers which were already re-queued. */
  requeued: jsonb("requeued").$type<number[]>().notNull().default(sql`'[]'::jsonb`),
  /** Question ids the player bought a hint for in this battle. */
  hinted: jsonb("hinted").$type<number[]>().notNull().default(sql`'[]'::jsonb`),
  status: text("status").$type<"active" | "won" | "retreated" | "fallen">().notNull().default("active"),
  xpEarned: integer("xp_earned").notNull().default(0),
  hearts: integer("hearts").notNull().default(3),
  maxHearts: integer("max_hearts").notNull().default(3),
  mana: integer("mana").notNull().default(1),
  enraged: boolean("enraged").notNull().default(false),
  /** Active spells: shield waiting to block, double strike waiting for a hit, options banished on a question. */
  effects: jsonb("effects").$type<BattleEffects>().notNull().default(sql`'{}'::jsonb`),
  /** When the current question appeared, for the crit window. */
  questionShownAt: timestamp("question_shown_at", { withTimezone: true }).notNull().defaultNow(),
  createdAt: createdAt(),
  endedAt: timestamp("ended_at", { withTimezone: true }),
}, (t) => [index("battles_user_idx").on(t.userId)]);

export const attempts = pgTable("attempts", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  battleId: integer("battle_id").references(() => battles.id, { onDelete: "set null" }),
  questionId: integer("question_id").notNull().references(() => questions.id, { onDelete: "cascade" }),
  topicId: integer("topic_id").notNull().references(() => topics.id, { onDelete: "cascade" }),
  chosenIndex: integer("chosen_index").notNull(),
  correct: boolean("correct").notNull(),
  xp: integer("xp").notNull().default(0),
  redemption: boolean("redemption").notNull().default(false),
  hinted: boolean("hinted").notNull().default(false),
  createdAt: createdAt(),
}, (t) => [index("attempts_topic_idx").on(t.userId, t.topicId, t.createdAt)]);

/** Every XP change. users.xp is kept equal to SUM(amount). */
export const xpLedger = pgTable("xp_ledger", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  amount: integer("amount").notNull(),
  reason: text("reason").$type<"answer" | "redemption" | "hint" | "daily_bonus" | "flashcard">().notNull(),
  ref: text("ref"),
  createdAt: createdAt(),
}, (t) => [index("xp_user_idx").on(t.userId)]);

export const dailyQuests = pgTable("daily_quests", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  examId: integer("exam_id").notNull().references(() => exams.id, { onDelete: "cascade" }),
  day: date("day").notNull(),
  goal: integer("goal").notNull(),
  topicIds: jsonb("topic_ids").$type<number[]>().notNull(),
  completed: boolean("completed").notNull().default(false),
}, (t) => [uniqueIndex("daily_user_day_idx").on(t.userId, t.examId, t.day)]);

export const hints = pgTable("hints", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  questionId: integer("question_id").notNull().references(() => questions.id, { onDelete: "cascade" }),
  battleId: integer("battle_id").references(() => battles.id, { onDelete: "set null" }),
  tier: integer("tier").notNull(),
  cost: integer("cost").notNull(),
  provider: text("provider").notNull(),
  text: text("text").notNull(),
  createdAt: createdAt(),
}, (t) => [index("hints_q_idx").on(t.userId, t.questionId)]);

export const trophies = pgTable("trophies", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  key: text("key").notNull(),
  earnedAt: createdAt(),
}, (t) => [uniqueIndex("trophy_user_key_idx").on(t.userId, t.key)]);
