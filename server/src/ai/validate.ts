import type { z } from "zod";
import { QuestPlanSchema, QuestionListSchema, type QuestPlan, type QuestionPlan } from "./schemas";

/** Strip ```json fences and parse. */
export function parseJsonText(text: string): unknown {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  return JSON.parse(cleaned);
}

function issues(err: z.ZodError) {
  return err.issues.slice(0, 12).map((i) => `${i.path.join(".")}: ${i.message}`).join("\n");
}

/** Shuffle options (Fisher-Yates) so the correct answer isn't always where the model put it. */
function shuffleOptions(q: QuestionPlan): QuestionPlan {
  const order = [0, 1, 2, 3];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return { ...q, options: order.map((i) => q.options[i]), answerIndex: order.indexOf(q.answerIndex) };
}

/**
 * Ask once, validate with the strict schema, and if it fails (malformed JSON or schema issues)
 * ask one more time with the problems listed. `ask(feedback)` returns raw (already JSON-parsed) model output.
 */
async function generateValidated<T>(schema: z.ZodType<T>, ask: (feedback?: string) => Promise<unknown>): Promise<T> {
  let feedback: string | undefined;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const raw = await ask(feedback);
      const r = schema.safeParse(raw);
      if (r.success) return r.data;
      if (attempt === 1) throw new Error(`Model output failed validation twice: ${issues(r.error)}`);
      feedback = `Your previous answer did not pass validation:\n${issues(r.error)}\nFix these problems and answer again.`;
    } catch (e) {
      if (!(e instanceof SyntaxError) || attempt === 1) throw e;
      feedback = `Your previous answer was not valid JSON (${e.message}). Reply with valid JSON matching the schema.`;
    }
  }
  throw new Error("Model output failed validation twice");
}

export async function validatedQuest(ask: (feedback?: string) => Promise<unknown>): Promise<QuestPlan> {
  const plan = await generateValidated(QuestPlanSchema, ask);
  return { worlds: plan.worlds.map((w) => ({ ...w, topics: w.topics.map((t) => ({ ...t, questions: t.questions.map(shuffleOptions) })) })) };
}

export async function validatedQuestions(ask: (feedback?: string) => Promise<unknown>): Promise<QuestionPlan[]> {
  const list = await generateValidated(QuestionListSchema, ask);
  return list.questions.map(shuffleOptions);
}
