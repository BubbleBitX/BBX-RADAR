import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { getEnv } from "./env";
import { emailStatus } from "./email";

export function ok<T>(data: T, init?: number | ResponseInit) {
  return NextResponse.json({ ok: true, data }, typeof init === "number" ? { status: init } : init);
}

export function fail(message: string, status = 400, details?: unknown) {
  return NextResponse.json({ ok: false, error: { message, details } }, { status });
}

export async function parseJson<T>(req: Request, schema: import("zod").ZodType<T>): Promise<T> {
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw parsed.error;
  return parsed.data;
}

export async function handleApiError(err: unknown) {
  if (err instanceof ZodError) {
    return fail("Validation error", 422, err.flatten());
  }
  console.error(err);
  return fail("Internal server error", 500);
}

export function unauthorized() { return fail("Unauthorized", 401); }
export function forbidden() { return fail("Forbidden", 403); }
export function notFound(msg = "Not found") { return fail(msg, 404); }

export function getRequestMeta(req: Request) {
  return {
    ip: (req.headers.get("x-forwarded-for") || "").split(",")[0]?.trim() || null,
    ua: req.headers.get("user-agent") || null,
  };
}

export function boolFromEnv(v: string | undefined, fallback = false) {
  if (v === undefined) return fallback;
  return ["1", "true", "yes", "on"].includes(v.toLowerCase());
}

export function appUrl(path = "") {
  const base = getEnv().APP_URL.replace(/\/+$/, "");
  return path ? `${base}${path.startsWith("/") ? "" : "/"}${path}` : base;
}

export function getAdapterRegistry() { return integrationRegistry(); }
export function integrationRegistry() {
  return [
    {
      key: "whop",
      name: "Whop",
      category: "billing",
      status: getEnv().WHOP_API_KEY ? "CONFIGURED" : "NOT_CONNECTED",
      description: "Billing, subscriptions, and entitlements source of truth.",
      requiredEnv: ["WHOP_API_KEY", "WHOP_WEBHOOK_SECRET", "NEXT_PUBLIC_WHOP_CHECKOUT_URL"],
      approvalRequirements: "Whop account, product/plan setup, webhook endpoint, and secret configuration.",
    },
    {
      key: "discord",
      name: "Discord",
      category: "notifications",
      status: (getEnv().DISCORD_BOT_TOKEN && getEnv().DISCORD_CLIENT_ID) ? "CONFIGURED" : "NOT_CONNECTED",
      description: "Optional alert delivery channel for user-linked Discord accounts.",
      requiredEnv: ["DISCORD_BOT_TOKEN", "DISCORD_CLIENT_ID", "DISCORD_CLIENT_SECRET", "DISCORD_REDIRECT_URI"],
      approvalRequirements: "Discord application, bot token, OAuth2 redirect configuration, and user consent.",
    },
    {
      key: "email",
      name: "Email (Resend/SMTP)",
      category: "notifications",
      status: emailStatus().configured ? "CONFIGURED" : "NOT_CONNECTED",
      description: "Transactional email for alerts and account lifecycle. Delivered inline on alert when configured; recorded as skipped otherwise.",
      requiredEnv: ["RESEND_API_KEY or SMTP_*", "EMAIL_FROM"],
      approvalRequirements: "Verified sender domain and provider credentials.",
    },
    {
      key: "retailer_sources",
      name: "Retailer Data Sources",
      category: "ingestion",
      status: "PARTIAL",
      description: "Official APIs, affiliate feeds, approved integrations, or permitted endpoints only. No bypass/scraping evasion.",
      requiredEnv: [],
      approvalRequirements: "Each source adapter requires compliance review and credential validation before production use.",
    },
  ];
}
