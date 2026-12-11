import type { ProviderName } from "@sq/shared";
import type { QuestPlan, QuestionPlan } from "./schemas";

export interface QuestInput {
  subject: string;
  /** Syllabus / notes text (already trimmed to the model budget). Empty = build from the subject name. */
  notes: string;
}

export interface QuestionsInput {
  subject: string;
  topic: string;
  summary: string;
  count: number;
  /** Prompts that already exist, so the model avoids duplicates. */
  existing: string[];
}

export interface HintInput {
  subject: string;
  topic: string;
  prompt: string;
  options: string[];
  answerIndex: number;
  explanation: string;
  /** 1 = guiding question, 2 = narrower clue, 3 = one worked step / eliminate options. */
  tier: number;
  previousHints: string[];
  /** Optional message from the player ("I think it's B because…"). */
  playerMessage?: string;
}

export interface AIProvider {
  name: ProviderName;
  label: string;
  generateQuest(input: QuestInput): Promise<QuestPlan>;
  generateQuestions(input: QuestionsInput): Promise<QuestionPlan[]>;
  hint(input: HintInput): Promise<string>;
}
