import { and, eq, gt, isNull, lt } from "drizzle-orm";
import { getDb } from "@/db/client";
import { auditLogs, passwordResetTokens, sessions, users } from "@/db/schema";
import { createId, createToken, hashToken } from "@/lib/id";
import { getEnv } from "@/lib/env";

/**
 * Single-use, hashed, expiring tokens for account lifecycle links.
 *
 * Rules enforced everywhere: only the SHA-256 hash is stored, a token works
 * once, an expired token is indistinguishable from a wrong one, and issuing a
 * new token invalidates every previous one for that user + purpose.
 */
export type TokenPurpose = "password_reset";

export function baseUrl(): string {
  const env = getEnv();
  return (env.NEXT_PUBLIC_APP_URL || env.APP_URL).replace(/\/+$/, "");
}

/**
 * Sent by email. When no provider is configured the reset link is returned to
 * the caller instead (dev/admin only) so local flows stay testable - the
 * response always says which happened.
 */
export async function issuePasswordResetToken(userId: string, now = new Date()) {
  const db = getDb();
  const env = getEnv();
  // Invalidate outstanding links first so a leaked older email cannot be used.
  await db
    .update(passwordResetTokens)
    .set({ usedAt: now })
    .where(and(eq(passwordResetTokens.userId, userId), isNull(passwordResetTokens.usedAt)));

  const token = createToken(32);
  const expiresAt = new Date(now.getTime() + env.PASSWORD_RESET_TTL_MINUTES * 60 * 1000);
  await db.insert(passwordResetTokens).values({
    id: createId("prt"),
    userId,
    tokenHash: hashToken(token),
    expiresAt,
    createdAt: now,
  });
  return { token, expiresAt };
}

/** Resolves a reset token to its user, or null when invalid/used/expired. */
export async function resolvePasswordResetToken(token: string, now = new Date()) {
  if (!token || token.length < 32) return null;
  const db = getDb();
  const [row] = await db
    .select({ id: passwordResetTokens.id, userId: passwordResetTokens.userId, email: users.email })
    .from(passwordResetTokens)
    .innerJoin(users, eq(passwordResetTokens.userId, users.id))
    .where(
      and(
        eq(passwordResetTokens.tokenHash, hashToken(token)),
        isNull(passwordResetTokens.usedAt),
        gt(passwordResetTokens.expiresAt, now),
      ),
    )
    .limit(1);
  return row ?? null;
}

export async function consumePasswordResetToken(tokenId: string, now = new Date()) {
  const db = getDb();
  await db.update(passwordResetTokens).set({ usedAt: now }).where(eq(passwordResetTokens.id, tokenId));
  // A password change invalidates every existing session for that user.
  const [row] = await db
    .select({ userId: passwordResetTokens.userId })
    .from(passwordResetTokens)
    .where(eq(passwordResetTokens.id, tokenId))
    .limit(1);
  if (row) await revokeUserSessions(row.userId, now);
  return row?.userId ?? null;
}

export async function revokeUserSessions(userId: string, now = new Date()) {
  const db = getDb();
  await db
    .update(sessions)
    .set({ revokedAt: now })
    .where(and(eq(sessions.userId, userId), isNull(sessions.revokedAt)));
}

/** Housekeeping: drop tokens that expired long ago. Safe to run any time. */
export async function pruneExpiredTokens(now = new Date()) {
  const db = getDb();
  const cutoff = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  await db.delete(passwordResetTokens).where(lt(passwordResetTokens.expiresAt, cutoff));
}

export async function recordAudit(input: {
  actorUserId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  ipAddress?: string | null;
  metadata?: Record<string, unknown>;
  now?: Date;
}) {
  const db = getDb();
  try {
    await db.insert(auditLogs).values({
      id: createId("aud"),
      actorUserId: input.actorUserId ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      metadataJson: input.metadata ? JSON.stringify(input.metadata) : null,
      ipAddress: input.ipAddress ?? null,
      createdAt: input.now ?? new Date(),
    });
  } catch (err) {
    // Auditing must never break the request it is describing.
    console.error("audit log write failed", { action: input.action, err: String(err) });
  }
}
