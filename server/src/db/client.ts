import path from "node:path";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { config, SERVER_ROOT } from "../config";
import * as schema from "./schema";

export type DB = NodePgDatabase<typeof schema>;

const MIGRATIONS = path.join(SERVER_ROOT, "drizzle");

let db: DB | undefined;
let close: (() => Promise<void>) | undefined;

/**
 * Opens the database once and runs migrations.
 * DATABASE_URL set → real Postgres via node-postgres. Otherwise → embedded PGlite (same SQL, same schema).
 */
export async function initDb(): Promise<DB> {
  if (db) return db;
  if (config.databaseUrl) {
    const { Pool } = await import("pg");
    const { drizzle } = await import("drizzle-orm/node-postgres");
    const { migrate } = await import("drizzle-orm/node-postgres/migrator");
    const pool = new Pool({ connectionString: config.databaseUrl });
    const d = drizzle(pool, { schema });
    await migrate(d, { migrationsFolder: MIGRATIONS });
    db = d;
    close = () => pool.end();
  } else {
    const { PGlite } = await import("@electric-sql/pglite");
    const { drizzle } = await import("drizzle-orm/pglite");
    const { migrate } = await import("drizzle-orm/pglite/migrator");
    if (!config.pgliteDir.startsWith("memory://")) {
      const fs = await import("node:fs");
      fs.mkdirSync(config.pgliteDir, { recursive: true });
    }
    const client = new PGlite(config.pgliteDir);
    const d = drizzle(client, { schema });
    await migrate(d, { migrationsFolder: MIGRATIONS });
    db = d as unknown as DB;
    close = () => client.close();
  }
  return db;
}

export function getDb(): DB {
  if (!db) throw new Error("Database not initialised: call initDb() first.");
  return db;
}

export async function closeDb() {
  await close?.();
  db = undefined;
  close = undefined;
}

export function dbKind() {
  return config.databaseUrl ? "postgres" : "pglite";
}
