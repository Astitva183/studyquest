import { config } from "../config";
import { createClaudeProvider } from "./claude";
import { createDeepSeekProvider } from "./deepseek";
import { createGeminiProvider } from "./gemini";
import { registerProvider } from "./index";

/** Register every provider whose API key is set. Demo mode is always available. */
export function registerConfiguredProviders() {
  const on: string[] = [];
  if (config.ai.anthropicKey) { registerProvider(createClaudeProvider()); on.push("claude"); }
  if (config.ai.geminiKey) { registerProvider(createGeminiProvider()); on.push("gemini"); }
  if (config.ai.deepseekKey) { registerProvider(createDeepSeekProvider()); on.push("deepseek"); }
  return on;
}
