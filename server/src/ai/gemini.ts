import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { config } from "../config";
import { HINT_SYSTEM, hintUser, QUEST_SYSTEM, questUser, QUESTIONS_SYSTEM, questionsUser, WireQuest, WireQuestions } from "./prompts";
import type { AIProvider } from "./types";
import { parseJsonText, validatedQuest, validatedQuestions } from "./validate";

/** Gemini via @google/genai, with JSON-schema constrained output. */
export function createGeminiProvider(): AIProvider {
  const ai = new GoogleGenAI({ apiKey: config.ai.geminiKey });
  const model = config.ai.geminiModel;

  async function structured(system: string, user: string, schema: z.ZodType, feedback?: string) {
    const r = await ai.models.generateContent({
      model,
      contents: feedback ? `${user}\n\n${feedback}` : user,
      config: {
        systemInstruction: system,
        responseMimeType: "application/json",
        responseJsonSchema: z.toJSONSchema(schema),
        maxOutputTokens: 16000,
      },
    });
    if (!r.text) throw new Error(`Gemini returned no text (${r.candidates?.[0]?.finishReason ?? "unknown"})`);
    return parseJsonText(r.text);
  }

  return {
    name: "gemini",
    label: `Gemini (${model})`,
    generateQuest: (input) => validatedQuest((fb) => structured(QUEST_SYSTEM, questUser(input), WireQuest, fb)),
    generateQuestions: (input) => validatedQuestions((fb) => structured(QUESTIONS_SYSTEM, questionsUser(input), WireQuestions, fb)),
    async hint(input) {
      const r = await ai.models.generateContent({
        model,
        contents: hintUser(input),
        config: { systemInstruction: HINT_SYSTEM, maxOutputTokens: 1000 },
      });
      const text = r.text?.trim();
      if (!text) throw new Error("Gemini returned an empty hint");
      return text;
    },
  };
}
