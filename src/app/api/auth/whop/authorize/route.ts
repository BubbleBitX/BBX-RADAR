import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import { getEnv } from "@/lib/env";
import { createToken } from "@/lib/id";

const WHOP_AUTHORIZE_URL = "https://whop.com/api/oauth/authorize";

export async function GET(_req: NextRequest) {
  const env = getEnv();
  if (!env.WHOP_CLIENT_ID || !env.WHOP_REDIRECT_URI) {
    return new Response(null, { status: 302, headers: { Location: `${env.NEXT_PUBLIC_APP_URL}/dashboard/billing?error=whop_not_configured` } });
  }

  const state = createToken(16);
  const cookieStore = await cookies();
  cookieStore.set("whop_oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    secure: env.NODE_ENV === "production",
    path: "/",
    maxAge: 600,
  });

  const url = new URL(WHOP_AUTHORIZE_URL);
  url.searchParams.set("client_id", env.WHOP_CLIENT_ID);
  url.searchParams.set("redirect_uri", env.WHOP_REDIRECT_URI);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "read");
  url.searchParams.set("state", state);

  return new Response(null, { status: 302, headers: { Location: url.toString() } });
}
