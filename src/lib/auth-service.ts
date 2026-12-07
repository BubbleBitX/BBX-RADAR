import { eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { users } from "@/db/schema";
import { hashPassword, verifyPassword } from "@/lib/password";
import { hashToken } from "@/lib/id";
import { getEnv } from "@/lib/env";
import { emailStatus, sendEmail } from "@/lib/email";
import {
  buildEmailVerificationEmail,
  buildPasswordChangedEmail,
  buildPasswordResetEmail,
} from "@/lib/email-lifecycle";
import { baseUrl, consumePasswordResetToken, issuePasswordResetToken, resolvePasswordResetToken } from "@/lib/auth-tokens";

/**
 * Password reset and email verification.
 *
 * Email verification tokens are stateless and self-describing:
 *   <expiryEpochSeconds>.<hash>
 * where hash = sha256(`${userId}:${expiry}:${AUTH_SECRET}`). Nothing is stored,
 * so an unauthenticated verify endpoint cannot be used to probe for accounts.
 */

export type SendOutcome = { sent: boolean; reason?: string };

async function deliver(to: string, email: { subject: string; html: string; text: string; headers: Record<string, string> }): Promise<SendOutcome> {
  if (!emailStatus().configured) return { sent: false, reason: "email_not_configured" };
  const result = await sendEmail({
    to,
    subject: email.subject,
    html: email.html,
    text: email.text,
    headers: email.headers,
  }, { timeoutMs: getEnv().EMAIL_DELIVERY_TIMEOUT_MS });
  if (result.status === "sent") return { sent: true };
  return { sent: false, reason: result.status === "skipped" ? "email_not_configured" : "email_failed" };
}

/** Always answers the same way, whether or not the address exists. */
export async function requestPasswordReset(rawEmail: string, now = new Date()) {
  const env = getEnv();
  const email = rawEmail.trim().toLowerCase();
  const db = getDb();
  const [user] = await db
    .select({ id: users.id, email: users.email, name: users.name, status: users.status })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  // Do not confirm whether an address is registered.
  if (!user || user.status !== "active") return { delivered: false as const, requested: true as const };

  const { token } = await issuePasswordResetToken(user.id, now);
  const resetUrl = `${baseUrl()}/reset-password?token=${token}`;
  const outcome = await deliver(user.email, buildPasswordResetEmail({
    recipientName: user.name,
    resetUrl,
    ttlMinutes: env.PASSWORD_RESET_TTL_MINUTES,
  }));

  return {
    delivered: outcome.sent,
    requested: true as const,
    reason: outcome.reason,
    // Local dev fallback so the flow is usable without a mail provider.
    devResetUrl: !outcome.sent && env.NODE_ENV !== "production" ? resetUrl : undefined,
  };
}

export type ResetResult =
  | { ok: true; userId: string; verifyDelivery: SendOutcome }
  | { ok: false; code: "invalid_token" | "weak_password" | "same_password" | "inactive" };

export async function resetPassword(input: { token: string; password: string }, now = new Date()): Promise<ResetResult> {
  if (input.password.length < 8) return { ok: false, code: "weak_password" };
  const resolved = await resolvePasswordResetToken(input.token, now);
  if (!resolved) return { ok: false, code: "invalid_token" };

  const db = getDb();
  const [user] = await db
    .select({ id: users.id, email: users.email, name: users.name, passwordHash: users.passwordHash, status: users.status })
    .from(users)
    .where(eq(users.id, resolved.userId))
    .limit(1);
  if (!user || user.status !== "active") return { ok: false, code: "inactive" };

  // Reusing your current password is almost always a mistake or a stale link.
  if (await verifyPassword(input.password, user.passwordHash)) return { ok: false, code: "same_password" };

  const passwordHash = await hashPassword(input.password);
  await db.update(users).set({ passwordHash, updatedAt: now }).where(eq(users.id, user.id));
  await consumePasswordResetToken(resolved.id, now);

  // Confirmation is best-effort: the password already changed.
  const notice = await deliver(user.email, buildPasswordChangedEmail({ recipientName: user.name, when: now }));
  return { ok: true, userId: user.id, verifyDelivery: notice };
}

export type VerifyResult =
  | { ok: true; alreadyVerified: boolean }
  | { ok: false; code: "invalid_token" | "expired" | "unknown_user" };

export async function verifyEmail(input: { token: string }, now = new Date()): Promise<VerifyResult> {
  const parsed = parseVerificationToken(input.token);
  if (!parsed) return { ok: false, code: "invalid_token" };
  if (parsed.expiresAt.getTime() < now.getTime()) return { ok: false, code: "expired" };

  const db = getDb();
  const [user] = await db
    .select({ id: users.id, emailVerifiedAt: users.emailVerifiedAt })
    .from(users)
    .where(eq(users.id, parsed.userId))
    .limit(1);
  if (!user) return { ok: false, code: "unknown_user" };
  if (user.emailVerifiedAt) return { ok: true, alreadyVerified: true };

  await db.update(users).set({ emailVerifiedAt: now, updatedAt: now }).where(eq(users.id, user.id));
  return { ok: true, alreadyVerified: false };
}

export async function sendVerificationEmail(input: { id: string; email: string; name: string }, now = new Date()): Promise<SendOutcome> {
  const env = getEnv();
  const token = createVerificationToken(input.id, now, env.EMAIL_VERIFICATION_TTL_HOURS);
  const verifyUrl = `${baseUrl()}/verify-email?token=${token}`;
  return deliver(input.email, buildEmailVerificationEmail({
    recipientName: input.name,
    verifyUrl,
    ttlHours: env.EMAIL_VERIFICATION_TTL_HOURS,
  }));
}

function verificationSignature(userId: string, expires: number): string {
  return hashToken(`${userId}:${expires}:${getEnv().AUTH_SECRET}`);
}

/** `<expirySeconds>.<userId>.<signature>` */
export function createVerificationToken(userId: string, now: Date, ttlHours: number): string {
  const expires = Math.floor(now.getTime() / 1000) + ttlHours * 3600;
  return `${expires}.${userId}.${verificationSignature(userId, expires)}`;
}

/** Verifies the signature locally; no database read and no account probing. */
export function parseVerificationToken(token: string): { userId: string; expiresAt: Date } | null {
  const [expiresRaw, userId, sig] = token.split(".");
  if (!expiresRaw || !userId || !sig) return null;
  const expires = Number(expiresRaw);
  if (!Number.isFinite(expires) || !/^usr_[0-9a-f-]{36}$/.test(userId)) return null;
  if (!timingSafeEqualStr(sig, verificationSignature(userId, expires))) return null;
  return { userId, expiresAt: new Date(expires * 1000) };
}

function timingSafeEqualStr(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
