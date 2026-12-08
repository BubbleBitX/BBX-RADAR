import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { users, discordAccounts } from "@/db/schema";
import { eq } from "drizzle-orm";
import { createId, createToken, hashToken } from "@/lib/id";
import { createSession } from "@/lib/session";
import { getEnv } from "@/lib/env";
import { handleApiError } from "@/lib/api";

/** Redirects must be NextResponse objects or cookies set via cookies() are dropped. */
function redirect(env: { NEXT_PUBLIC_APP_URL: string }, path: string) {
  return NextResponse.redirect(new URL(path, env.NEXT_PUBLIC_APP_URL));
}

function clearOAuthCookie(res: NextResponse) {
  res.cookies.set("discord_oauth_state", "", { httpOnly: true, sameSite: "lax", path: "/", expires: new Date(0) });
}

const DISCORD_TOKEN_URL = "https://discord.com/api/oauth2/token";
const DISCORD_ME_URL = "https://discord.com/api/users/@me";

export async function GET(req: NextRequest) {
  try {
    const env = getEnv();
    const url = new URL(req.url);
    const code = url.searchParams.get("code");
    const state = url.searchParams.get("state");
    const error = url.searchParams.get("error");

    if (error) {
      const res = redirect(env, "/dashboard/integrations?error=discord_denied");
      clearOAuthCookie(res);
      return res;
    }

    if (!code) {
      return redirect(env, "/dashboard/integrations?error=discord_no_code");
    }

    if (!env.DISCORD_CLIENT_ID || !env.DISCORD_CLIENT_SECRET || !env.DISCORD_REDIRECT_URI) {
      return redirect(env, "/dashboard/integrations?error=discord_not_configured");
    }

    const cookieStore = await cookies();
    const savedState = cookieStore.get("discord_oauth_state")?.value;
    cookieStore.set("discord_oauth_state", "", { httpOnly: true, sameSite: "lax", secure: env.NODE_ENV === "production", path: "/", expires: new Date(0) });
    if (!savedState || savedState !== state) {
      const res = redirect(env, "/dashboard/integrations?error=discord_invalid_state");
      clearOAuthCookie(res);
      return res;
    }

    const tokenRes = await fetch(DISCORD_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        client_id: env.DISCORD_CLIENT_ID,
        client_secret: env.DISCORD_CLIENT_SECRET,
        code,
        redirect_uri: env.DISCORD_REDIRECT_URI,
      }),
    });

    if (!tokenRes.ok) {
      const res = redirect(env, "/dashboard/integrations?error=discord_token_exchange_failed");
      clearOAuthCookie(res);
      return res;
    }

    const tokenData = await tokenRes.json();
    const accessToken = tokenData.access_token as string | undefined;

    let discordUserId: string | null = null;
    let discordEmail: string | null = null;
    let discordUsername: string | null = null;

    if (accessToken) {
      try {
        const meRes = await fetch(DISCORD_ME_URL, { headers: { Authorization: `Bearer ${accessToken}` } });
        if (meRes.ok) {
          const me = await meRes.json();
          discordUserId = me.id || null;
          discordEmail = me.email || null;
          discordUsername = me.username || null;
        }
      } catch { /* profile fetch is best-effort */ }
    }

    if (!discordUserId) {
      return new Response(null, { status: 302, headers: { Location: `${env.NEXT_PUBLIC_APP_URL}/dashboard/integrations?error=discord_no_identity` } });
    }

    const db = getDb();
    let userId: string;

    const linked = await db.select({ userId: discordAccounts.userId }).from(discordAccounts).where(eq(discordAccounts.discordUserId, discordUserId)).limit(1);
    if (linked[0]) {
      userId = linked[0].userId;
    } else {
      let resolveEmail = discordEmail;
      if (!resolveEmail) {
        resolveEmail = `discord_${discordUserId}@users.bubblebitx.local`;
      }
      resolveEmail = resolveEmail.toLowerCase();

      const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, resolveEmail)).limit(1);
      if (existing[0]) {
        userId = existing[0].id;
      } else {
        const id = createId("usr");
        await db.insert(users).values({ id, email: resolveEmail, passwordHash: hashToken(createToken(32)), name: discordUsername || resolveEmail, role: "customer", status: "active" });
        userId = id;
      }

      await db.insert(discordAccounts).values({
        id: createId("discord"),
        userId,
        discordUserId,
        username: discordUsername || null,
        accessTokenEncrypted: accessToken || null,
        scopes: "identify email",
        connectedAt: new Date(),
      });
    }

    const session = await createSession(userId, req.headers.get("x-forwarded-for") || undefined, req.headers.get("user-agent") || undefined);

    // Attach the session cookie explicitly: a plain 302 Response would drop it,
    // which bounced users straight back to /login after a successful connect.
    const res = redirect(env, "/dashboard/integrations?discord_connected=1");
    if (session.token) {
      res.cookies.set(session.cookieName, session.token, {
        httpOnly: true,
        sameSite: "lax",
        secure: session.cookieSecure,
        path: "/",
        expires: session.expiresAt,
      });
    }
    clearOAuthCookie(res);
    return res;
  } catch (err) {
    return handleApiError(err);
  }
}
