import { cookies } from "next/headers";
import { getDb } from "@/db/client";
import { sessions, users } from "@/db/schema";
import { eq, and, gt, isNull } from "drizzle-orm";
import { createId, createToken, hashToken } from "./id";
import { getEnv } from "./env";

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  role: string;
  status: string;
  workspaceMode: string;
  emailVerifiedAt: Date | null;
};

export async function createSession(userId: string, ipAddress?: string, userAgent?: string) {
  const env = getEnv();
  const token = createToken(32);
  const tokenHash = hashToken(token);
  const now = Date.now();
  const expiresAt = new Date(now + env.SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);
  const id = createId("sess");
  const db = getDb();
  await db.insert(sessions).values({
    id,
    userId,
    tokenHash,
    expiresAt,
    ipAddress,
    userAgent,
  });
  const cookieStore = await cookies();
  cookieStore.set(env.SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
  // Callers that return a raw redirect must attach the cookie themselves
  // (cookies().set() only lands on NextResponse objects).
  return {
    id,
    expiresAt,
    token,
    cookieName: env.SESSION_COOKIE_NAME,
    cookieSecure: env.NODE_ENV === "production",
  };
}

export async function getCurrentSession(): Promise<{ user: SessionUser; sessionId: string } | null> {
  const env = getEnv();
  const cookieStore = await cookies();
  const token = cookieStore.get(env.SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  const tokenHash = hashToken(token);
  const db = getDb();
  const now = new Date();
  const rows = await db
    .select({
      sessionId: sessions.id,
      expiresAt: sessions.expiresAt,
      user: {
        id: users.id,
        email: users.email,
        name: users.name,
        role: users.role,
        status: users.status,
        workspaceMode: users.workspaceMode,
        emailVerifiedAt: users.emailVerifiedAt,
      },
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, now), isNull(sessions.revokedAt)))
    .limit(1);

  const row = rows[0];
  if (!row) return null;
  if (row.user.status !== "active") return null;
  return { user: row.user, sessionId: row.sessionId };
}

export async function revokeCurrentSession() {
  const env = getEnv();
  const cookieStore = await cookies();
  const token = cookieStore.get(env.SESSION_COOKIE_NAME)?.value;
  if (token) {
    const tokenHash = hashToken(token);
    const db = getDb();
    await db.update(sessions).set({ revokedAt: new Date() }).where(eq(sessions.tokenHash, tokenHash));
  }
  cookieStore.set(env.SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: env.NODE_ENV === "production",
    path: "/",
    expires: new Date(0),
  });
}
