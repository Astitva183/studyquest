import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
export const SERVER_ROOT = path.resolve(here, "..");

const env = process.env;
const isTest = env.NODE_ENV === "test" || !!env.VITEST;

export const config = {
  port: Number(env.PORT ?? 4000),
  isTest,
  isProd: env.NODE_ENV === "production",
  /** Set to use a real Postgres (Docker, Neon, Supabase). Unset = embedded PGlite. */
  databaseUrl: env.DATABASE_URL || undefined,
  /** PGlite data folder; "memory://" keeps everything in RAM (used by tests). */
  pgliteDir: env.PGLITE_DIR || (isTest ? "memory://" : path.join(SERVER_ROOT, ".data", "pglite")),
  jwtSecret: env.JWT_SECRET || "dev-only-secret-change-me",
  clientOrigin: env.CLIENT_ORIGIN || "http://localhost:5173",
  ai: {
    provider: env.AI_PROVIDER as "claude" | "gemini" | "deepseek" | "demo" | undefined,
    anthropicKey: env.ANTHROPIC_API_KEY,
    anthropicModel: env.ANTHROPIC_MODEL || "claude-opus-5-5",
    geminiKey: env.GEMINI_API_KEY,
    geminiModel: env.GEMINI_MODEL || "gemini-2.5-flash",
    deepseekKey: env.DEEPSEEK_API_KEY,
    deepseekModel: env.DEEPSEEK_MODEL || "deepseek-chat",
    deepseekBaseUrl: env.DEEPSEEK_BASE_URL || "https://api.deepseek.com",
    /** Max characters of notes sent to the model. */
    maxNotesChars: Number(env.AI_MAX_NOTES_CHARS ?? 24000),
  },
};

if (config.isProd && config.jwtSecret === "dev-only-secret-change-me") {
  throw new Error("Set JWT_SECRET in production.");
}
