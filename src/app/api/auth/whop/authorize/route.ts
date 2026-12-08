import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import { getEnv } from "@/lib/env";

const WHOP_AUTHORIZE_URL = "https://api.whop.com/oauth/authorize";
const WHOP_OAUTH_SCOPE = "openid profile email";

function base64url(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("base64url");
}

async function sha256Base64url(input: string): Promise<string> {
  const digest = Buffer.from(input, "utf8");
  // Node exposes createHash; S256 challenge is base64url(sha256(verifier))
  const { createHash } = await import("node:crypto");
  return createHash("sha256").update(digest).digest("base64url");
}

export async function GET(_req: NextRequest) {
  const env = getEnv();
  if (!env.WHOP_CLIENT_ID || !env.WHOP_REDIRECT_URI) {
    return new Response(null, { status: 302, headers: { Location: `${env.NEXT_PUBLIC_APP_URL}/dashboard/billing?error=whop_not_configured` } });
  }

  // Whop uses OAuth 2.1 + PKCE: a code_verifier is generated per attempt, the S256
  // challenge travels with the authorize request, and the verifier is exchanged in the
  // callback. Both are held in short-lived httpOnly cookies, together with the CSRF state.
  const state = base64url(crypto.getRandomValues(new Uint8Array(16)));
  const nonce = base64url(crypto.getRandomValues(new Uint8Array(16)));
  const codeVerifier = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const codeChallenge = await sha256Base64url(codeVerifier);

  const cookieStore = await cookies();
  const cookieOpts = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: env.NODE_ENV === "production",
    path: "/",
    maxAge: 600,
  };
  cookieStore.set("whop_oauth_state", state, cookieOpts);
  cookieStore.set("whop_oauth_nonce", nonce, cookieOpts);
  cookieStore.set("whop_oauth_verifier", codeVerifier, cookieOpts);

  const url = new URL(WHOP_AUTHORIZE_URL);
  url.searchParams.set("client_id", env.WHOP_CLIENT_ID);
  url.searchParams.set("redirect_uri", env.WHOP_REDIRECT_URI);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", WHOP_OAUTH_SCOPE);
  url.searchParams.set("state", state);
  url.searchParams.set("nonce", nonce);
  url.searchParams.set("code_challenge", codeChallenge);
  url.searchParams.set("code_challenge_method", "S256");

  return new Response(null, { status: 302, headers: { Location: url.toString() } });
}
