// Compatibility alias. Early deployments advertised
// /api/integrations/discord/callback as DISCORD_REDIRECT_URI (see .env.example
// and docs), so some providers and environments still redirect there. The
// canonical handler lives at /api/auth/discord/callback.
export const dynamic = "force-dynamic";

export { GET } from "../../../auth/discord/callback/route";
