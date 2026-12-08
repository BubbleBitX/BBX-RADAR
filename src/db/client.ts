import { createClient, type Client } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import * as schema from "./schema";
import fs from "node:fs";
import path from "node:path";

let _client: Client | null = null;
let _db: LibSQLDatabase<typeof schema> | null = null;

export const DEFAULT_DATABASE_URL = "file:./data/bbx-radar.db";

/**
 * Creates the directory for a local SQLite file. Remote libSQL/Turso URLs need
 * nothing. The fallback path is anchored to a literal `data` directory so
 * Turbopack can trace it statically - resolving an arbitrary variable under
 * `process.cwd()` makes the bundler pull the whole project into the deployment.
 * Hosted deployments (Turso) never hit this branch.
 */
function ensureFileDir(dbUrl: string) {
  if (!dbUrl.startsWith("file:")) return;
  const filePath = dbUrl.replace(/^file:/, "");
  const abs = path.isAbsolute(filePath)
    ? filePath
    : path.join(process.cwd(), "data", path.basename(filePath));
  fs.mkdirSync(path.dirname(abs), { recursive: true });
}

/** True for remote libSQL/Turso URLs (anything that is not a local file). */
export function isRemoteDatabase(dbUrl: string): boolean {
  return !dbUrl.startsWith("file:");
}

/**
 * Validates the database configuration before a connection is created.
 * A remote libSQL/Turso URL without its auth token would otherwise fail at the
 * first query (or worse, look healthy and read an empty database). Fail fast instead.
 */
export function resolveDatabaseConfig(
  env: NodeJS.ProcessEnv = process.env,
): { url: string; authToken?: string } {
  // Vercel's Turso integration provisions TURSO_* names that cannot be renamed;
  // treat them as aliases when the canonical names are absent.
  const url = env.DATABASE_URL || env.TURSO_DATABASE_URL || DEFAULT_DATABASE_URL;
  const authToken = env.DATABASE_AUTH_TOKEN || env.TURSO_AUTH_TOKEN || undefined;
  const supported = url.startsWith("file:") || /^(libsql|https?):\/\//.test(url);
  if (!supported) {
    throw new Error(`Unsupported DATABASE_URL scheme: ${url}. Use file:..., libsql://..., or https://...`);
  }
  if (isRemoteDatabase(url) && !authToken) {
    throw new Error(
      `DATABASE_URL points at a remote database (${url}) but DATABASE_AUTH_TOKEN is not set. ` +
        "Turso/libSQL requires a database token for remote connections.",
    );
  }
  return { url, authToken };
}

export function getDb() {
  if (_db) return _db;
  const { url, authToken } = resolveDatabaseConfig();
  ensureFileDir(url);
  _client = createClient({ url, authToken });
  _db = drizzle(_client, { schema });
  return _db;
}

export function getDbClient() {
  getDb();
  return _client!;
}

/** Applies committed Drizzle migrations. Used by tests, bootstrap and the migrate script. */
export async function migrateDatabase(db = getDb()) {
  await migrate(db, { migrationsFolder: "drizzle" });
}