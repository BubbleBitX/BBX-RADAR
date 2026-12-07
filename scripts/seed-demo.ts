/**
 * Seeds one deterministic demo fixture for the first registered user.
 * Demo data is explicitly labelled and is never presented as a live retailer.
 */
import { createId } from "../src/lib/id";
import { getDb } from "../src/db/client";
import {
  alertRules,
  priceHistory,
  productSources,
  products,
  users,
  watchlists,
  watchlistItems,
} from "../src/db/schema";
import { eq } from "drizzle-orm";

async function main() {
  const db = getDb();
  const [user] = await db.select().from(users).limit(1);
  if (!user) {
    console.error("No user found. Run db:seed or register first.");
    process.exit(1);
  }

  const now = new Date();
  let [watchlist] = await db
    .select()
    .from(watchlists)
    .where(eq(watchlists.userId, user.id))
    .limit(1);

  if (!watchlist) {
    const watchlistId = createId("wl");
    await db.insert(watchlists).values({
      id: watchlistId,
      userId: user.id,
      name: "Demo Watchlist",
      description: "Seeded demo watchlist",
      isDefault: true,
      createdAt: now,
      updatedAt: now,
    });
    [watchlist] = await db.select().from(watchlists).where(eq(watchlists.id, watchlistId)).limit(1);
  }

  const canonicalUrl = `demo://seed/${user.id}`;
  const [existing] = await db.select().from(products).where(eq(products.canonicalUrl, canonicalUrl)).limit(1);
  if (existing) {
    console.log(`Demo product already seeded for ${user.email} (${existing.id})`);
    return;
  }

  const productId = createId("prod");
  const sourceId = createId("psrc");

  await db.insert(products).values({
    id: productId,
    createdBy: user.id,
    title: "Demo Monitor Product",
    brand: "Demo",
    category: "Test fixture",
    imageUrl: null,
    canonicalUrl,
    currency: "USD",
    msrpPrice: 120,
    currentPrice: 100,
    availabilityStatus: "in_stock",
    isActive: true,
    isMonitored: true,
    metadataJson: JSON.stringify({ seeded: true, demo: true }),
    lastCheckedAt: null,
    createdAt: now,
    updatedAt: now,
  });

  await db.insert(productSources).values({
    id: sourceId,
    productId,
    retailerId: null,
    sourceType: "DEMO",
    providerId: "demo",
    sourceUrl: `demo://seed/${user.id}/fixture`,
    externalProductId: null,
    isEnabled: true,
    failureCount: 0,
    metadataJson: JSON.stringify({
      demoScript: [
        { price: 100, availability: "in_stock" },
        { price: 94, availability: "in_stock" },
        { price: 88, availability: "in_stock" },
        { price: 88, availability: "out_of_stock" },
        { price: 88, availability: "in_stock" },
      ],
    }),
    createdAt: now,
    updatedAt: now,
  });

  await db.insert(priceHistory).values({
    id: createId("ph"),
    productId,
    sourceId,
    price: 100,
    currency: "USD",
    availabilityStatus: "in_stock",
    rawPayloadJson: JSON.stringify({ seed: true, demo: true }),
    observedAt: now,
  });

  await db.insert(watchlistItems).values({
    id: createId("wli"),
    watchlistId: watchlist.id,
    productId,
    userId: user.id,
    notes: "Seeded demo item",
    priority: 0,
    desiredPrice: 95,
    notifyOnAnyDrop: true,
    notifyOnPriceDrop: true,
    notifyOnRestock: true,
    isPaused: false,
    createdAt: now,
  });

  await db.insert(alertRules).values({
    id: createId("rule"),
    userId: user.id,
    productId,
    watchlistId: watchlist.id,
    ruleType: "price_below",
    threshold: "95",
    isActive: true,
    cooldownMinutes: 60,
    channels: "in_app",
    createdAt: now,
    updatedAt: now,
  });

  console.log(`Seeded demo product ${productId} for ${user.email} in watchlist ${watchlist.id}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
