import type { BattleKind, NodeState, ProviderName } from "@sq/shared";

export type Player = {
  id: number; name: string; email: string | null; isGuest: boolean;
  xp: number; level: number; into: number; needed: number; rank: string;
  dailyStreak: number; bestDailyStreak: number; bestCombo: number; aiProvider: ProviderName | null;
};

export type MapTopic = {
  id: number; name: string; summary: string; position: number; state: NodeState;
  cleared: boolean; weak: boolean; accuracy: number | null; answered: number;
  questionCount: number; cardCount: number; cardsSeen: number; reviewDue: boolean; nextReviewAt: string | null;
};
export type MapWorld = {
  id: number; name: string; biome: string; position: number; unlockLevel: number;
  open: boolean; cleared: boolean; topics: MapTopic[];
};
export type Exam = { id: number; subject: string; examDate: string; daysLeft: number };
export type QuestMap = { exam: Exam; readiness: number; finalBossOpen: boolean; worlds: MapWorld[] };

export type Today = {
  exam: Exam; readiness: number; finalBossOpen: boolean; topicsLeft: number;
  dailyQuest: { day: string; goal: number; completed: boolean; bonus: number;
    items: { topicId: number; name: string; state: NodeState; kind: "boss" | "redemption"; done: boolean }[] };
  redemptions: { topicId: number; name: string; accuracy: number | null }[];
  reviews: { topicId: number; name: string }[];
  dailyStreak: number;
};

/** A card's picture cue: a real picture found for it (with its credit), or a simple diagram drawn by the AI. */
export type CardVisual =
  | { kind: "image"; url: string; source: "wikimedia" | "unsplash" | "pexels"; link: string; title?: string; author?: string; license?: string }
  | { kind: "svg"; svg: string };
export type Card = { id: number; topicId: number; front: string; back: string; cue: string; tough: boolean; seenAt: string | null; visual: CardVisual | null };
export type CardsResponse = { topic: { id: number; name: string; summary: string; state: NodeState }; cards: Card[] };

export type Hint = { tier: number; text: string };
export type Battle = {
  id: number; kind: BattleKind; topicId: number | null; topicName: string | null; topicWeak?: boolean;
  status: "active" | "won" | "retreated" | "fallen"; hp: number; maxHp: number; combo: number; xpEarned: number; remaining: number;
  hearts: number; maxHearts: number; mana: number; maxMana: number; enraged: boolean; shield: boolean; double: boolean;
  current: null | {
    id: number; prompt: string; options: string[]; difficulty: number; topicId: number; hints: Hint[]; hintsLeft: number; isRetry: boolean;
    /** Options removed by Banish. */
    banished: number[];
    /** Quick-answer window; msLeft is null once a hint was bought. */
    crit: { windowMs: number; msLeft: number | null };
  };
  player: { xp: number; level: number; into: number; needed: number; rank: string };
  hintCost: number;
};
export type Trophy = { key: string; name: string; desc: string; earned?: boolean; earnedAt?: string | null };
export type AnswerResult = {
  correct: boolean; answerIndex: number; explanation: string; xpGained: number; damage: number; hinted: boolean;
  combo: number; requeued: boolean;
  crit: boolean; doubled: boolean; heartLost: boolean; shieldUsed: boolean; enragedNow: boolean; manaGained: number;
  levelUp: null | { from: number; to: number; rank: string };
  trophies: Trophy[];
  daily: null | { bonus: number; dailyStreak: number };
  outcome: null | { message: string; cleared?: boolean; firstClear?: boolean; weakLifted?: boolean; reviewStage?: number };
  battle: Battle;
};
export type SpellKey = "scry" | "banish" | "shield" | "double";
export type SpellResult = { spell: SpellKey; card: Card | null; battle: Battle };
export type HintResult = { hint: { tier: number; text: string; provider: string; cost: number }; xp: number; battle: Battle };

export type Profile = {
  player: Player;
  totals: { answered: number; correct: number; accuracy: number | null };
  xpByDay: { day: string; xp: number }[];
  topics: { id: number; name: string; world: string; state: NodeState; accuracy: number | null; answered: number }[];
  trophies: (Trophy & { earned: boolean })[];
};
export type Providers = { providers: { name: ProviderName; label: string }[]; selected: ProviderName | null };
