import { getEnv } from "./env";

/** Programs we can attribute. Add a new entry only after the program approves the account. */
export type AffiliateProgram = "amazon" | "ebay" | "shopify" | "other" | "none";

export type AffiliateConfig = {
  amazonTag: string;
  ebayCampaignId: string;
  trackingEnabled: boolean;
};

export const AFFILIATE_DISCLOSURE =
  "We may earn a commission when you buy through retailer links. Prices and availability are shown from the last recorded observation, not live.";

const AMAZON_HOST = /(^|\.)amazon\.(com|co\.uk|de|fr|ca|it|es|com\.au|co\.jp|in|com\.br|mx|nl|se|pl|sg|ae|sa|ie|be|tr)$/i;
const EBAY_HOST = /(^|\.)ebay\.(com|co\.uk|de|fr|it|es|ca|com\.au|ie|nl|at|ch|be|pl|com\.sg|com\.my|ph|co\.nz)$/i;

export function getAffiliateConfig(): AffiliateConfig {
  const env = getEnv();
  return {
    amazonTag: env.AFFILIATE_AMAZON_TAG.trim(),
    ebayCampaignId: env.AFFILIATE_EBAY_CAMPAIGN_ID.trim(),
    trackingEnabled: env.AFFILIATE_CLICK_TRACKING === "on",
  };
}

export function detectAffiliateProgram(rawUrl: string): AffiliateProgram {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return "none";
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return "none";
  if (AMAZON_HOST.test(parsed.hostname)) return "amazon";
  if (EBAY_HOST.test(parsed.hostname)) return "ebay";
  if (parsed.hostname.endsWith("myshopify.com")) return "shopify";
  return "other";
}

/**
 * Attach an affiliate identifier without changing the destination product.
 * Unknown/untaggable destinations are returned unchanged, never broken.
 */
export function buildAffiliateUrl(
  rawUrl: string,
  config: AffiliateConfig,
  options: { customId?: string } = {},
): { url: string; program: AffiliateProgram; tagged: boolean } {
  const program = detectAffiliateProgram(rawUrl);
  if (program === "none") return { url: rawUrl, program, tagged: false };

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { url: rawUrl, program, tagged: false };
  }

  if (program === "amazon" && config.amazonTag) {
    parsed.searchParams.set("tag", config.amazonTag);
    return { url: parsed.toString(), program, tagged: true };
  }

  if (program === "ebay" && config.ebayCampaignId) {
    parsed.searchParams.set("campid", config.ebayCampaignId);
    parsed.searchParams.set("mkcid", "1");
    parsed.searchParams.set("mkevt", "1");
    parsed.searchParams.set("toolid", "10001");
    if (options.customId) parsed.searchParams.set("customid", options.customId);
    return { url: parsed.toString(), program, tagged: true };
  }

  return { url: parsed.toString(), program, tagged: false };
}

/** True when the URL can be sent to a browser. Blocks javascript:, data:, demo:// etc. */
export function isSafeOutboundUrl(rawUrl: string | null | undefined): rawUrl is string {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}
