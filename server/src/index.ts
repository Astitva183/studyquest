import { config } from "./config";
import { createApp } from "./app";
import { dbKind, initDb } from "./db/client";
import { registerConfiguredProviders } from "./ai/providers";

await initDb();
const ai = registerConfiguredProviders();
createApp().listen(config.port, () => {
  console.log(`⚔  StudyQuest API on http://localhost:${config.port}  (db: ${dbKind()}, ai: ${ai.length ? ai.join(", ") : "demo mode only"})`);
});
