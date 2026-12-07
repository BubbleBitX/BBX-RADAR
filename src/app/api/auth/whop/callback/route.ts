import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import { getDb } from "@/db/client";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { createId, createToken, hashToken } from "@/lib/id";
import { createSession } from "@/lib/session";
import { getEnv } from "@/lib/env";
import { handleApiError } from "@/lib/api";

const WHOP_TOKEN_URL = "https://whop.com/api/oauth/token";
const WHOP_ME_URL = "https://whop.com/api/v1/users/@me";

export async function GET(req: NextRequest) {
  try {
    const env = getEnv();
    const url = new URL(req.url);
    const code = url.searchParams.get("code");
    const state = url.searchParams.get("state");
    const error = url.searchParams.get("error");

    if (error) {
      return new Response(null, { status: 302, headers: { Location: `${env.NEXT_PUBLIC_APP_URL}/dashboard/billing?error=whop_denied` } });
    }

    if (!code) {
      return new Response(null, { status: 302, headers: { Location: `${env.NEXT_PUBLIC_APP_URL}/dashboard/billing?error=whop_no_code` } });
    }

    if (!env.WHOP_CLIENT_ID || !env.WHOP_CLIENT_SECRET || !env.WHOP_REDIRECT_URI) {
      return new Response(null, { status: 302, headers: { Location: `${env.NEXT_PUBLIC_APP_URL}/dashboard/billing?error=whop_not_configured` } });
    }

    // CSRF: verify state against the cookie set in /authorize
    const cookieStore = await cookies();
    const savedState = cookieStore.get("whop_oauth_state")?.value;
    cookieStore.set("whop_oauth_state", "", { httpOnly: true, sameSite: "lax", secure: env.NODE_ENV === "production", path: "/", expires: new Date(0) });
    if (!savedState || savedState !== state) {
      return new Response(null, { status: 302, headers: { Location: `${env.NEXT_PUBLIC_APP_URL}/dashboard/billing?error=whop_invalid_state` } });
    }

    const tokenRes = await fetch(WHOP_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        client_id: env.WHOP_CLIENT_ID,
        client_secret: env.WHOP_CLIENT_SECRET,
        code,
        redirect_uri: env.WHOP_REDIRECT_URI,
      }),
    });

    if (!tokenRes.ok) {
      return new Response(null, { status: 302, headers: { Location: `${env.NEXT_PUBLIC_APP_URL}/dashboard/billing?error=whop_token_exchange_failed` } });
    }

    const tokenData = await tokenRes.json();
    const accessToken = tokenData.access_token as string | undefined;

    // Resolve Whop identity
    let whopEmail: string | null = null;
    let whopId: string | null = null;
    if (accessToken) {
      try {
        const meRes = await fetch(WHOP_ME_URL, { headers: { Authorization: `Bearer ${accessToken}` } });
        if (meRes.ok) {
          const me = await meRes.json();
          whopEmail = me.email || null;
          whopId = me.id || me.user_id || null;
        }
      } catch { /* profile fetch is best-effort */ }
    }

    const db = getDb();
    let userId: string;

    if (whopEmail) {
      const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, whopEmail.toLowerCase())).limit(1);
      if (existing[0]) {
        userId = existing[0].id;
      } else {
        const id = createId("usr");
        await db.insert(users).values({ id, email: whopEmail.toLowerCase(), passwordHash: hashToken(createToken(32)), name: whopEmail, role: "customer", status: "active" });
        userId = id;
      }
    } else if (whopId) {
      // Fallback: stable pseudonymous email from Whop id when no email is available
      const fallbackEmail = `whop_${whopId}@users.bubblebitx.local`;
      const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, fallbackEmail)).limit(1);
      if (existing[0]) {
        userId = existing[0].id;
      } else {
        const id = createId("usr");
        await db.insert(users).values({ id, email: fallbackEmail, passwordHash: hashToken(createToken(32)), name: `Whop User`, role: "customer", status: "active" });
        userId = id;
      }
    } else {
      return new Response(null, { status: 302, headers: { Location: `${env.NEXT_PUBLIC_APP_URL}/dashboard/billing?error=whop_no_identity` } });
    }

    await createSession(userId, req.headers.get("x-forwarded-for") || undefined, req.headers.get("user-agent") || undefined);

    return new Response(null, { status: 302, headers: { Location: `${env.NEXT_PUBLIC_APP_URL}/dashboard?whop_connected=1` } });
  } catch (err) {
    return handleApiError(err);
  }
}
