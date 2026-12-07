import { ok } from "@/lib/api";
import { getDb } from "@/db/client";
import { sql } from "drizzle-orm";
import { getEnv } from "@/lib/env";

export async function GET() {
  const env = getEnv();
  const checks: Record<string, unknown> = {};
  try {
    getDb().run(sql`SELECT 1`);
    checks.database = "ok";
  } catch { checks.database = "error"; }
  checks.auth = "ok"; // session-based, no external dependency
  checks.billing = env.WHOP_API_KEY ? "configured" : "not_configured";
  checks.discord = (env.DISCORD_BOT_TOKEN && env.DISCORD_CLIENT_ID) ? "configured" : "not_configured";
  const ready = checks.database === "ok";
  return ok({ ready, checks, timestamp: new Date().toISOString() }, ready ? 200 : 503);
}
