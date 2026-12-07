import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { verifyPassword } from "@/lib/password";
import { createSession } from "@/lib/session";
import { getEnv } from "@/lib/env";
import { ok, fail, handleApiError } from "@/lib/api";

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    const data = schema.parse(await req.json());
    const db = getDb();
    const email = data.email.toLowerCase();
    const row = await db.select().from(users).where(eq(users.email, email)).limit(1);
    const user = row[0];
    if (!user) return fail("Invalid email or password", 401);
    if (user.status !== "active") return fail("Account is not active", 403);
    const valid = await verifyPassword(data.password, user.passwordHash);
    if (!valid) return fail("Invalid email or password", 401);
    // Opt-in enforcement: operators can require confirmation without a code change.
    const required = getEnv().AUTH_ALLOW_UNVERIFIED_LOGIN === "false";
    if (required && !user.emailVerifiedAt) {
      return fail("Please confirm your email before signing in.", 403, { code: "email_unverified" });
    }

    await createSession(user.id, req.headers.get("x-forwarded-for") || undefined, req.headers.get("user-agent") || undefined);
    return ok({
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
      emailVerified: Boolean(user.emailVerifiedAt),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
