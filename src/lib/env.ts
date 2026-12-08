import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_NAME: z.string().default("BUBBLEBITX RADAR"),
  APP_URL: z.string().url().default("http://localhost:3000"),
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  NEXT_PUBLIC_APP_NAME: z.string().default("BUBBLEBITX RADAR"),
  AUTH_SECRET: z.string().min(16).default("dev-secret-change-me-in-production-32chars"),
  SESSION_COOKIE_NAME: z.string().default("bbx_radar_session"),
  SESSION_TTL_DAYS: z.coerce.number().int().positive().default(30),
  DATABASE_URL: z.string().default("file:./data/bbx-radar.db"),
  DATABASE_AUTH_TOKEN: z.string().optional().default(""),
  /** Vercel Turso integration sets these names and they cannot be renamed in the dashboard. */
  TURSO_DATABASE_URL: z.string().optional().default(""),
  TURSO_AUTH_TOKEN: z.string().optional().default(""),
  WHOP_API_KEY: z.string().optional().default(""),
  WHOP_WEBHOOK_SECRET: z.string().optional().default(""),
  WHOP_APP_ID: z.string().optional().default(""),
  WHOP_COMPANY_ID: z.string().optional().default(""),
  WHOP_CLIENT_ID: z.string().optional().default(""),
  WHOP_CLIENT_SECRET: z.string().optional().default(""),
  NEXT_PUBLIC_WHOP_CHECKOUT_URL: z.string().optional().default(""),
  WHOP_REDIRECT_URI: z.string().url().optional().default(""),
  DISCORD_BOT_TOKEN: z.string().optional().default(""),
  DISCORD_CLIENT_ID: z.string().optional().default(""),
  DISCORD_CLIENT_SECRET: z.string().optional().default(""),
  DISCORD_REDIRECT_URI: z.string().optional().default(""),
  EMAIL_PROVIDER: z.string().optional().default(""),
  EMAIL_FROM: z.string().optional().default(""),
  SMTP_HOST: z.string().optional().default(""),
  SMTP_PORT: z.string().optional().default(""),
  SMTP_USER: z.string().optional().default(""),
  SMTP_PASS: z.string().optional().default(""),
  RESEND_API_KEY: z.string().optional().default(""),
  MONITORING_ENABLED: z.string().optional().default("true"),
  MONITORING_DEFAULT_INTERVAL_MINUTES: z.coerce.number().int().positive().default(15),
  MONITORING_MAX_CONCURRENCY: z.coerce.number().int().positive().default(5),
  ALERT_DEDUPE_WINDOW_MINUTES: z.coerce.number().int().positive().default(60),
  /** How long one-click links inside alert emails stay valid. */
  ALERT_ACTION_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),
  EMAIL_DELIVERY_MAX_ATTEMPTS: z.coerce.number().int().positive().default(3),
  /** Lifecycle link lifetimes. Shorter is safer for reset links. */
  PASSWORD_RESET_TTL_MINUTES: z.coerce.number().int().positive().default(60),
  EMAIL_VERIFICATION_TTL_HOURS: z.coerce.number().int().positive().default(24),
  /** When true, unverified accounts still get a session (verification is a nudge, not a wall). */
  AUTH_ALLOW_UNVERIFIED_LOGIN: z.enum(["true", "false"]).default("true"),
  EMAIL_DELIVERY_TIMEOUT_MS: z.coerce.number().int().positive().default(10_000),
  ADMIN_EMAIL: z.string().email().default("admin@bubblebitx.local"),
  ADMIN_PASSWORD: z.string().min(8).default("ChangeMe123!"),
  AFFILIATE_AMAZON_TAG: z.string().optional().default(""),
  AFFILIATE_EBAY_CAMPAIGN_ID: z.string().optional().default(""),
  AFFILIATE_CLICK_TRACKING: z.enum(["on", "off"]).default("on"),
  LOG_LEVEL: z.string().default("info"),
});

export type Env = z.infer<typeof envSchema>;

let _env: Env | null = null;

export function getEnv(): Env {
  if (_env) return _env;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid environment configuration: ${issues}`);
  }
  const env = parsed.data;
  // The Vercel x Turso integration provisions TURSO_DATABASE_URL / TURSO_AUTH_TOKEN and
  // does not allow renaming them. Treat them as aliases whenever the canonical names are absent.
  if (env.TURSO_DATABASE_URL && env.DATABASE_URL === "file:./data/bbx-radar.db") {
    env.DATABASE_URL = env.TURSO_DATABASE_URL;
  }
  if (env.TURSO_AUTH_TOKEN && !env.DATABASE_AUTH_TOKEN) {
    env.DATABASE_AUTH_TOKEN = env.TURSO_AUTH_TOKEN;
  }
  _env = env;
  return _env;
}

/** Test-only: drop the memoised parse so the next getEnv() re-reads process.env. */
export function resetEnvCache(): void {
  _env = null;
}

export function getPublicEnv() {
  const env = getEnv();
  return {
    APP_NAME: env.NEXT_PUBLIC_APP_NAME,
    APP_URL: env.NEXT_PUBLIC_APP_URL,
    WHOP_CHECKOUT_URL: env.NEXT_PUBLIC_WHOP_CHECKOUT_URL,
  };
}
