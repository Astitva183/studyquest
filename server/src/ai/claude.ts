import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod";
import { config } from "../config";
import { HINT_SYSTEM, hintUser, QUEST_SYSTEM, questUser, QUESTIONS_SYSTEM, questionsUser, WireQuest, WireQuestions } from "./prompts";
import type { AIProvider } from "./types";
import { validatedQuest, validatedQuestions } from "./validate";

/**
 * Claude via the official SDK. Structured output with messages.parse + a zod format,
 * and server-side refusal fallbacks ("default" routing) so a declined request is retried on a fallback model.
 */
export function createClaudeProvider(): AIProvider {
  const client = new Anthropic({ apiKey: config.ai.anthropicKey, timeout: 180_000 });
  const model = config.ai.anthropicModel;

  async function structured<T extends z.ZodType>(system: string, user: string, schema: T, effort: "low" | "medium", feedback?: string) {
    const response = await client.beta.messages.parse({
      model,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort, format: zodOutputFormat(schema) },
      system,
      messages: [{ role: "user", content: feedback ? `${user}\n\n${feedback}` : user }],
    });
    if (response.stop_reason === "refusal") throw new Error(`Claude declined (${response.stop_details?.category ?? "unknown"})`);
    if (response.stop_reason === "max_tokens") throw new Error("Claude ran out of output tokens");
    if (!response.parsed_output) throw new Error("Claude returned no parsable output");
    return response.parsed_output as unknown;
  }

  return {
    name: "claude",
    label: `Claude (${model})`,
    generateQuest: (input) =>
      validatedQuest((fb) => structured(QUEST_SYSTEM, questUser(input), WireQuest, "medium", fb)),
    generateQuestions: (input) =>
      validatedQuestions((fb) => structured(QUESTIONS_SYSTEM, questionsUser(input), WireQuestions, "low", fb)),
    async hint(input) {
      const response = await client.beta.messages.create({
        model,
        max_tokens: 2000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        output_config: { effort: "low" },
        system: HINT_SYSTEM,
        messages: [{ role: "user", content: hintUser(input) }],
      });
      if (response.stop_reason === "refusal") throw new Error("Claude declined the hint");
      const text = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join(" ").trim();
      if (!text) throw new Error("Claude returned an empty hint");
      return text;
    },
  };
}
