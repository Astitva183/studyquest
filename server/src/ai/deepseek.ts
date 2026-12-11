import OpenAI from "openai";
import type { z } from "zod";
import { config } from "../config";
import {
  HINT_SYSTEM, hintUser, jsonInstruction, QUEST_SYSTEM, questUser, QUESTIONS_SYSTEM, questionsUser, WireQuest, WireQuestions,
} from "./prompts";
import type { AIProvider } from "./types";
import { parseJsonText, validatedQuest, validatedQuestions } from "./validate";

/** DeepSeek through its OpenAI-compatible API (JSON mode; the schema goes in the prompt). */
export function createDeepSeekProvider(): AIProvider {
  const client = new OpenAI({ apiKey: config.ai.deepseekKey, baseURL: config.ai.deepseekBaseUrl, timeout: 180_000 });
  const model = config.ai.deepseekModel;

  async function structured(system: string, user: string, schema: z.ZodType, feedback?: string) {
    const r = await client.chat.completions.create({
      model,
      max_tokens: 8000,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: `${system}\n\n${jsonInstruction(schema)}` },
        { role: "user", content: feedback ? `${user}\n\n${feedback}` : user },
      ],
    });
    const text = r.choices[0]?.message?.content;
    if (!text) throw new Error(`DeepSeek returned no content (${r.choices[0]?.finish_reason ?? "unknown"})`);
    return parseJsonText(text);
  }

  return {
    name: "deepseek",
    label: `DeepSeek (${model})`,
    generateQuest: (input) => validatedQuest((fb) => structured(QUEST_SYSTEM, questUser(input), WireQuest, fb)),
    generateQuestions: (input) => validatedQuestions((fb) => structured(QUESTIONS_SYSTEM, questionsUser(input), WireQuestions, fb)),
    async hint(input) {
      const r = await client.chat.completions.create({
        model,
        max_tokens: 400,
        messages: [{ role: "system", content: HINT_SYSTEM }, { role: "user", content: hintUser(input) }],
      });
      const text = r.choices[0]?.message?.content?.trim();
      if (!text) throw new Error("DeepSeek returned an empty hint");
      return text;
    },
  };
}
