/* eslint-disable @typescript-eslint/no-explicit-any */
import { beforeAll, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";

const mockCookies = vi.hoisted(() => new Map<string, string>());

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      mockCookies.has(name) ? { name, value: mockCookies.get(name) as string } : undefined,
    set: (name: string, value: string) => {
      if (value === "") mockCookies.delete(name);
      else mockCookies.set(name, value);
    },
    delete: (name: string) => mockCookies.delete(name),
  }),
  headers: async () => new Headers(),
}));

import { getDb, migrateDatabase } from "@/db/client";
import { passwordResetTokens, sessions, users } from "@/db/schema";
import { getEnv, resetEnvCache } from "@/lib/env";
import * as register from "@/app/api/auth/register/route";
import * as login from "@/app/api/auth/login/route";
import * as forgot from "@/app/api/auth/forgot-password/route";
import * as reset from "@/app/api/auth/reset-password/route";
import * as verify from "@/app/api/auth/verify-email/route";
import * as resendVerify from "@/app/api/auth/verify-email/resend/route";

const BASE = "http://localhost:3000";

function jsonRequest(path: string, method: string, body?: unknown) {
  return new NextRequest(`${BASE}${path}`, {
    method,
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function read(res: Response | undefined) {
  if (!res) throw new Error("route returned no response");
  return (await res.json()) as any;
}

const PASSWORD = "correct-horse-battery";
const NEW_PASSWORD = "a-better-battery-staple";

async function signUp(suffix: string) {
  mockCookies.clear();
  const email = `lifecycle.${suffix}.${Date.now()}@example.com`;
  const res = await register.POST(jsonRequest("/api/auth/register", "POST", {
    email, name: "Lifecycle Buyer", password: PASSWORD,
  }));
  const data = await read(res);
  expect(res.status).toBe(201);
  return { email, userId: data.data.user.id as string, body: data.data };
}

/** Pulls the reset token straight out of the reset URL the dev fallback returns. */
function tokenFrom(url: string | undefined): string {
  const match = /token=([a-f0-9]+)/.exec(url ?? "");
  return match?.[1] ?? "";
}

describe("account lifecycle: password reset + email verification", () => {
  beforeAll(async () => {
    await migrateDatabase(getDb());
    resetEnvCache();
    // No mail provider in tests; the dev reset fallback makes the flow drivable.
    process.env.RESEND_API_KEY = "";
    process.env.SMTP_HOST = "";
    expect(getEnv().NODE_ENV).toBe("test");
  });

  it("registers without confirming email and reports the verification outcome honestly", async () => {
    const { body, userId } = await signUp("register");
    expect(body.emailVerificationSent).toBe(false);
    const db = getDb();
    const [row] = await db.select().from(users).where(eq(users.id, userId));
    expect(row.emailVerifiedAt).toBeNull();
  });

  it("resets a password end to end and signs out other sessions", async () => {
    const { email, userId } = await signUp("reset");
    const db = getDb();

    // Another device stays signed in until the password changes.
    const other = await login.POST(jsonRequest("/api/auth/login", "POST", { email, password: PASSWORD }));
    expect(other.status).toBe(200);
    const liveSessions = await db.select().from(sessions).where(eq(sessions.userId, userId));
    expect(liveSessions.filter((s) => !s.revokedAt).length).toBe(2);

    const forgotRes = await forgot.POST(jsonRequest("/api/auth/forgot-password", "POST", { email }));
    expect(forgotRes.status).toBe(200);
    const forgotBody = await read(forgotRes);
    const token = tokenFrom(forgotBody.data.devResetUrl);
    expect(token).toMatch(/^[a-f0-9]{64}$/);

    // Only the hash is stored.
    const tokens = await db.select().from(passwordResetTokens).where(eq(passwordResetTokens.userId, userId));
    expect(tokens).toHaveLength(1);
    expect(tokens[0].tokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(tokens[0].tokenHash).not.toBe(token);

    const resetRes = await reset.POST(jsonRequest("/api/auth/reset-password", "POST", { token, password: NEW_PASSWORD }));
    expect(resetRes.status).toBe(200);

    // Old password rejected, new one accepted.
    const oldLogin = await login.POST(jsonRequest("/api/auth/login", "POST", { email, password: PASSWORD }));
    expect(oldLogin.status).toBe(401);
    const newLogin = await login.POST(jsonRequest("/api/auth/login", "POST", { email, password: NEW_PASSWORD }));
    expect(newLogin.status).toBe(200);

    // Every session created before the change is revoked.
    const sessionRows = await db.select().from(sessions).where(eq(sessions.userId, userId));
    const stale = sessionRows.filter((s) => !s.revokedAt && s.createdAt.getTime() <= tokens[0].createdAt.getTime());
    expect(stale).toHaveLength(0);
  });

  it("rejects the same reset token twice", async () => {
    const { email } = await signUp("replay");
    const forgotBody = await read(await forgot.POST(jsonRequest("/api/auth/forgot-password", "POST", { email })));
    const token = tokenFrom(forgotBody.data.devResetUrl);

    const first = await reset.POST(jsonRequest("/api/auth/reset-password", "POST", { token, password: NEW_PASSWORD }));
    expect(first.status).toBe(200);
    const second = await reset.POST(jsonRequest("/api/auth/reset-password", "POST", { token, password: "another-password-99" }));
    expect(second.status).toBe(400);
  });

  it("invalidates an older reset link when a newer one is issued", async () => {
    const { email } = await signUp("supersede");
    const first = await read(await forgot.POST(jsonRequest("/api/auth/forgot-password", "POST", { email })));
    const second = await read(await forgot.POST(jsonRequest("/api/auth/forgot-password", "POST", { email })));
    const oldToken = tokenFrom(first.data.devResetUrl);
    const newToken = tokenFrom(second.data.devResetUrl);
    expect(oldToken).not.toBe(newToken);

    const stale = await reset.POST(jsonRequest("/api/auth/reset-password", "POST", { token: oldToken, password: NEW_PASSWORD }));
    expect(stale.status).toBe(400);
    const fresh = await reset.POST(jsonRequest("/api/auth/reset-password", "POST", { token: newToken, password: NEW_PASSWORD }));
    expect(fresh.status).toBe(200);
  });

  it("answers identically for unknown addresses so accounts cannot be probed", async () => {
    const { email } = await signUp("probe");
    const known = await read(await forgot.POST(jsonRequest("/api/auth/forgot-password", "POST", { email })));
    const unknown = await read(
      await forgot.POST(jsonRequest("/api/auth/forgot-password", "POST", { email: "nobody-here@example.com" })),
    );
    expect(unknown.data.message).toBe(known.data.message);
    expect(unknown.data.emailConfigured).toBe(known.data.emailConfigured);
    // The unknown address gets no usable link at all.
    expect(unknown.data.devResetUrl).toBeUndefined();
  });

  it("rejects expired reset tokens", async () => {
    const { userId, email } = await signUp("expiry");
    const token = tokenFrom((await read(await forgot.POST(jsonRequest("/api/auth/forgot-password", "POST", { email })))).data.devResetUrl);
    const db = getDb();
    await db
      .update(passwordResetTokens)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(passwordResetTokens.userId, userId));
    const res = await reset.POST(jsonRequest("/api/auth/reset-password", "POST", { token, password: NEW_PASSWORD }));
    expect(res.status).toBe(400);
  });

  it("verifies an email with the signed token and reports repeat visits", async () => {
    const { userId } = await signUp("verify");
    const { createVerificationToken } = await import("@/lib/auth-service");
    const token = createVerificationToken(userId, new Date(), 24);
    expect(token.split(".")).toHaveLength(3);

    const res = await verify.POST(jsonRequest("/api/auth/verify-email", "POST", { token }));
    expect(res.status).toBe(200);
    expect((await read(res)).data.alreadyVerified).toBe(false);

    const db = getDb();
    const [row] = await db.select().from(users).where(eq(users.id, userId));
    expect(row.emailVerifiedAt).not.toBeNull();

    const again = await verify.POST(jsonRequest("/api/auth/verify-email", "POST", { token }));
    expect(again.status).toBe(200);
    expect((await read(again)).data.alreadyVerified).toBe(true);
  });

  it("rejects tampered and expired verification tokens", async () => {
    const { userId } = await signUp("tamper");
    const env = getEnv();
    const future = Math.floor(Date.now() / 1000) + 3600;

    // Attempting to confirm someone else's account fails.
    const forged = `${future}.${userId}.${"0".repeat(64)}`;
    const forgedRes = await verify.POST(jsonRequest("/api/auth/verify-email", "POST", { token: forged }));
    expect(forgedRes.status).toBe(400);
    const db = getDb();
    const [row] = await db.select().from(users).where(eq(users.id, userId));
    expect(row.emailVerifiedAt).toBeNull();

    // A correctly signed but already-expired link is refused.
    const { createVerificationToken } = await import("@/lib/auth-service");
    const expired = createVerificationToken(userId, new Date(Date.now() - 48 * 3600 * 1000), env.EMAIL_VERIFICATION_TTL_HOURS);
    const expiredRes = await verify.POST(jsonRequest("/api/auth/verify-email", "POST", { token: expired }));
    expect(expiredRes.status).toBe(410);
  });

  it("resends confirmation only for the signed-in unverified account", async () => {
    const { email } = await signUp("resend");
    const res = await resendVerify.POST();
    expect(res?.status).toBe(200);
    const body = await read(res);
    expect(body.data.sent).toBe(false);
    expect(body.data.reason).toBe("email_not_configured");

    mockCookies.clear();
    const anonymous = await resendVerify.POST();
    expect(anonymous?.status).toBe(401);
    expect(email).toBeTruthy();
  });
});
