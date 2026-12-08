import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import { getDb } from "@/db/client";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { createId, createToken, hashToken } from "@/lib/id";
import { createSession } from "@/lib/session";
import { getEnv } from "@/lib/env";
import { handleApiError } from "@/lib/api";

const WHOP_TOKEN_URL = "https://api.whop.com/oauth/token";
const WHOP_USERINFO_URL = "https://api.whop.com/oauth/userinfo";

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
    const codeVerifier = cookieStore.get("whop_oauth_verifier")?.value;
    const savedNonce = cookieStore.get("whop_oauth_nonce")?.value;
    for (const name of ["whop_oauth_state", "whop_oauth_verifier", "whop_oauth_nonce"]) {
      cookieStore.set(name, "", { httpOnly: true, sameSite: "lax", secure: env.NODE_ENV === "production", path: "/", expires: new Date(0) });
    }
    if (!savedState || savedState !== state) {
      return new Response(null, { status: 302, headers: { Location: `${env.NEXT_PUBLIC_APP_URL}/dashboard/billing?error=whop_invalid_state` } });
    }
    if (!codeVerifier) {
      return new Response(null, { status: 302, headers: { Location: `${env.NEXT_PUBLIC_APP_URL}/dashboard/billing?error=whop_missing_verifier` } });
    }

    // Whop OAuth 2.1: token exchange is JSON and requires the PKCE code_verifier.
    const tokenRes = await fetch(WHOP_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        grant_type: "authorization_code",
        client_id: env.WHOP_CLIENT_ID,
        client_secret: env.WHOP_CLIENT_SECRET,
        code,
        redirect_uri: env.WHOP_REDIRECT_URI,
        code_verifier: codeVerifier,
      }),
    });

    if (!tokenRes.ok) {
      return new Response(null, { status: 302, headers: { Location: `${env.NEXT_PUBLIC_APP_URL}/dashboard/billing?error=whop_token_exchange_failed` } });
    }

    const tokenData = await tokenRes.json();
    const accessToken = tokenData.access_token as string | undefined;
    const idToken = tokenData.id_token as string | undefined;

    // Verify the OIDC nonce when an id_token was issued (replay/CSRF guard).
    if (idToken && savedNonce) {
      try {
        const payload = JSON.parse(Buffer.from(idToken.split(".")[1] ?? "", "base64url").toString("utf8"));
        if (payload.nonce !== savedNonce) {
          return new Response(null, { status: 302, headers: { Location: `${env.NEXT_PUBLIC_APP_URL}/dashboard/billing?error=whop_nonce_mismatch` } });
        }
      } catch { /* nonce check is best-effort when the token shape is unexpected */ }
    }

    // Resolve Whop identity from the OIDC userinfo endpoint.
    let whopEmail: string | null = null;
    let whopId: string | null = null;
    if (accessToken) {
      try {
        const meRes = await fetch(WHOP_USERINFO_URL, { headers: { Authorization: `Bearer ${accessToken}` } });
        if (meRes.ok) {
          const me = await meRes.json();
          whopEmail = me.email || null;
          whopId = me.sub || me.id || me.user_id || null;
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
