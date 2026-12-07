import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

// Every test file gets its own throwaway SQLite database. Never the dev DB.
const dir = mkdtempSync(path.join(tmpdir(), "bbx-radar-test-"));
const dbPath = path.join(dir, "test.db").replaceAll("\\", "/");

process.env.DATABASE_URL = `file:${dbPath}`;
(process.env as Record<string, string | undefined>).NODE_ENV = "test";
process.env.AUTH_SECRET = "test-secret-value-at-least-32-characters";
process.env.MONITORING_ENABLED = "true";
process.env.MONITORING_DEMO_DISABLED = "false";
process.env.MONITORING_ALLOWED_HOSTS = "";
process.env.AFFILIATE_AMAZON_TAG = "bbx-test-20";
process.env.AFFILIATE_EBAY_CAMPAIGN_ID = "5338000000";
process.env.AFFILIATE_CLICK_TRACKING = "on";
// Tests must never talk to a real mail provider, even if .env.local holds a key.
process.env.RESEND_API_KEY = "";
process.env.SMTP_HOST = "";
process.env.SMTP_USER = "";
process.env.SMTP_PASS = "";
process.env.EMAIL_PROVIDER = "";

export const TEST_DB_PATH = dbPath;
