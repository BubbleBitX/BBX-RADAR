import { ok } from "@/lib/api";
import { getDb } from "@/db/client";
import { sql } from "drizzle-orm";

export async function GET() {
  const checks: Record<string, unknown> = { app: "ok" };
  try {
    const db = getDb();
    await db.run(sql`SELECT 1`);
    checks.database = "ok";
  } catch (e) {
    checks.database = "error";
    checks.databaseError = e instanceof Error ? e.message : String(e);
  }
  const healthy = checks.database === "ok";
  return ok({ status: healthy ? "healthy" : "degraded", checks, timestamp: new Date().toISOString() }, healthy ? 200 : 503);
}
