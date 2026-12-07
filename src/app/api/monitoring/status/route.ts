import { ok, handleApiError } from "@/lib/api";
import { requireUser } from "@/lib/guards";
import { getDb } from "@/db/client";
import { products, alertRules, alerts, priceHistory, watchlistItems } from "@/db/schema";
import { and, count, desc, eq, inArray } from "drizzle-orm";
import { listProviders } from "@/lib/monitoring/providers";

export async function GET() {
  try {
    const auth = await requireUser();
    if ("error" in auth) return auth.error;
    const db = getDb();
    const userId = auth.session.user.id;

    const tracked = await db
      .select({ productId: watchlistItems.productId })
      .from(watchlistItems)
      .where(eq(watchlistItems.userId, userId));
    const ids = tracked.map((t) => t.productId);

    const [productCount] = ids.length
      ? await db.select({ c: count() }).from(products).where(and(eq(products.isActive, true), inArray(products.id, ids)))
      : [{ c: 0 }];
    const [ruleCount] = await db
      .select({ c: count() })
      .from(alertRules)
      .where(and(eq(alertRules.userId, userId), eq(alertRules.isActive, true)));
    const [alertCount] = await db.select({ c: count() }).from(alerts).where(eq(alerts.userId, userId));
    const [obs] = ids.length
      ? await db.select({ c: count() }).from(priceHistory).where(inArray(priceHistory.productId, ids))
      : [{ c: 0 }];

    const [lastObs] = ids.length
      ? await db
          .select({ observedAt: priceHistory.observedAt })
          .from(priceHistory)
          .where(inArray(priceHistory.productId, ids))
          .orderBy(desc(priceHistory.observedAt))
          .limit(1)
      : [];

    return ok({
      status: {
        activeProducts: productCount?.c ?? 0,
        activeRules: ruleCount?.c ?? 0,
        userAlerts: alertCount?.c ?? 0,
        totalObservations: obs?.c ?? 0,
        lastObservationAt: lastObs?.observedAt ?? null,
        providers: listProviders().map((p) => ({
          id: p.id,
          name: p.name,
          isDemo: p.isDemo,
          enabled: p.enabled,
          configured: p.isConfigured(),
          health: p.health(),
          attribution: p.attribution,
          supportedOperations: p.supportedOperations,
        })),
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
