import request from "supertest";
import { afterAll, beforeAll } from "vitest";
import { createApp } from "../src/app";
import { closeDb, initDb } from "../src/db/client";
import { clock } from "../src/lib/clock";

/** Fresh in-memory PGlite per test file + a supertest agent that keeps cookies. */
export function setupApp() {
  const ctx = { app: undefined as unknown as ReturnType<typeof createApp> };
  beforeAll(async () => {
    process.env.ANTHROPIC_API_KEY = ""; // never call real AI in tests
    await initDb();
    ctx.app = createApp();
  });
  afterAll(async () => {
    clock.reset();
    await closeDb();
  });
  return {
    agent: () => request.agent(ctx.app),
    req: () => request(ctx.app),
  };
}
