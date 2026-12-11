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
  /** Free picture lookup for flashcards (Wikimedia Commons needs no key). Off in tests. */
  images: {
    enabled: env.IMAGE_LOOKUP ? env.IMAGE_LOOKUP !== "off" : !isTest,
    unsplashKey: env.UNSPLASH_ACCESS_KEY || undefined,
    pexelsKey: env.PEXELS_API_KEY || undefined,
    /** Wikimedia asks API clients to identify themselves; add a contact URL or email here if you deploy. */
    userAgent: env.IMAGE_USER_AGENT || "StudyQuest/1.0 (educational study app)",
    timeoutMs: Number(env.IMAGE_TIMEOUT_MS ?? 3500),
  },
};

if (config.isProd && config.jwtSecret === "dev-only-secret-change-me") {
  throw new Error("Set JWT_SECRET in production.");
}
