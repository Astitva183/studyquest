import { z } from "zod";

export const BIOMES = ["coast", "forest", "lake", "mountain", "plains", "swamp", "desert", "castle"] as const;

export const QuestionSchema = z.object({
  prompt: z.string().min(5).max(400),
  options: z.array(z.string().min(1).max(200)).length(4),
  answerIndex: z.number().int().min(0).max(3),
  difficulty: z.number().int().min(1).max(3),
  explanation: z.string().max(500).default(""),
}).refine((q) => new Set(q.options.map((o) => o.trim().toLowerCase())).size === 4, {
  message: "options must be 4 distinct answers",
});

export const VISUAL_TYPES = ["diagram", "photo", "svg"] as const;

/** The picture cue for a card. Lenient: a bad visual never fails the whole quest, it just falls back to the emoji. */
export const VisualSchema = z.object({
  type: z.enum(VISUAL_TYPES).catch("diagram"),
  query: z.string().transform((s) => s.trim().slice(0, 100)).catch(""),
  svg: z.string().catch(""),
});

export const CardSchema = z.object({
  front: z.string().min(1).max(200),
  back: z.string().min(1).max(400),
  cue: z.string().trim().min(1).max(24).catch("📜"),
  visual: VisualSchema.optional().catch(undefined),
});

export const TopicPlanSchema = z.object({
  name: z.string().min(2).max(60),
  summary: z.string().max(300).default(""),
  cards: z.array(CardSchema).min(2).max(10),
  questions: z.array(QuestionSchema).min(4).max(12),
});

export const WorldPlanSchema = z.object({
  name: z.string().min(2).max(60),
  biome: z.enum(BIOMES).catch("forest"),
  topics: z.array(TopicPlanSchema).min(1).max(6),
});

export const QuestPlanSchema = z.object({
  worlds: z.array(WorldPlanSchema).min(1).max(5),
});

export const QuestionListSchema = z.object({ questions: z.array(QuestionSchema).min(1).max(12) });

export type QuestionPlan = z.infer<typeof QuestionSchema>;
export type CardPlan = z.infer<typeof CardSchema>;
export type TopicPlan = z.infer<typeof TopicPlanSchema>;
export type WorldPlan = z.infer<typeof WorldPlanSchema>;
export type QuestPlan = z.infer<typeof QuestPlanSchema>;
