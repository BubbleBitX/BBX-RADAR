import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { affiliateClicks, products, watchlistItems, watchlists } from "@/db/schema";
import { getCurrentSession } from "@/lib/session";
import { buildAffiliateUrl, getAffiliateConfig, isSafeOutboundUrl } from "@/lib/affiliate";
import { createId } from "@/lib/id";

export const dynamic = "force-dynamic";

const ALLOWED_SOURCES = new Set(["product_page", "alert", "opportunities"]);

/**
 * Tracked outbound retailer link. Only http(s) destinations are ever sent to
 * the browser. Clicks are logged for revenue attribution; a logging failure
 * must never block the shopper.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ productId: string }> }) {
  const { productId } = await params;
  const db = getDb();

  const [product] = await db
    .select({ id: products.id, canonicalUrl: products.canonicalUrl, title: products.title })
    .from(products)
    .where(eq(products.id, productId))
    .limit(1);

  if (!product) {
    return NextResponse.redirect(new URL("/dashboard/discover", req.url), 302);
  }

  const session = await getCurrentSession();
  if (session) {
    const tracked = await db
      .select({ id: watchlistItems.id })
      .from(watchlistItems)
      .innerJoin(watchlists, eq(watchlistItems.watchlistId, watchlists.id))
      .where(and(eq(watchlistItems.productId, productId), eq(watchlists.userId, session.user.id)))
      .limit(1);
    if (tracked.length === 0) {
      return NextResponse.redirect(new URL(`/dashboard/discover?q=${encodeURIComponent(product.title)}`, req.url), 302);
    }
  }

  if (!isSafeOutboundUrl(product.canonicalUrl)) {
    return NextResponse.redirect(new URL(`/dashboard/products/${product.id}`, req.url), 302);
  }

  const config = getAffiliateConfig();
  const source = ALLOWED_SOURCES.has(req.nextUrl.searchParams.get("src") ?? "")
    ? (req.nextUrl.searchParams.get("src") as string)
    : "product_page";
  const { url, program } = buildAffiliateUrl(product.canonicalUrl, config, { customId: product.id });

  if (config.trackingEnabled) {
    try {
      await db.insert(affiliateClicks).values({
        id: createId("clk"),
        userId: session?.user.id ?? null,
        productId: product.id,
        provider: program,
        source,
        destinationUrl: url.slice(0, 2000),
      });
    } catch {
      // Attribution is best-effort; the shopper still reaches the retailer.
    }
  }

  const response = NextResponse.redirect(url, 302);
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}
