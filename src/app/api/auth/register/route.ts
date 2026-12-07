import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import { users, watchlists } from "@/db/schema";
import { eq } from "drizzle-orm";
import { hashPassword } from "@/lib/password";
import { createSession } from "@/lib/session";
import { createId } from "@/lib/id";
import { ok, fail, handleApiError } from "@/lib/api";
import { sendVerificationEmail } from "@/lib/auth-service";

const schema = z.object({
  email: z.string().email(),
  name: z.string().min(2).max(64),
  password: z.string().min(8).max(128),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const data = schema.parse(body);
    const db = getDb();
    const email = data.email.toLowerCase();
    const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
    if (existing[0]) return fail("An account with this email already exists", 409);

    const id = createId("usr");
    const passwordHash = await hashPassword(data.password);
    await db.insert(users).values({
      id,
      email,
      passwordHash,
      name: data.name,
      role: "customer",
      status: "active",
    });
    // Every account starts with a default watchlist so tracking works immediately.
    await db.insert(watchlists).values({
      id: createId("wl"),
      userId: id,
      name: "My Watchlist",
      description: null,
      isDefault: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    // Verification is a nudge, not a wall: the account works immediately but the
    // first email tells the customer how to confirm their address.
    const verification = await sendVerificationEmail({ id, email, name: data.name });

    await createSession(id, req.headers.get("x-forwarded-for") || undefined, req.headers.get("user-agent") || undefined);
    return ok(
      {
        user: { id, email, name: data.name, role: "customer" },
        emailVerificationSent: verification.sent,
      },
      201,
    );
  } catch (err) {
    return handleApiError(err);
  }
}
