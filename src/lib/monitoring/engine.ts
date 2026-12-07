import { and, asc, count, desc, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  alertRules,
  jobRuns,
  priceHistory,
  productSources,
  products,
  retailers,
  watchlistItems,
} from "@/db/schema";
import { createId } from "@/lib/id";
import {
  createAlertIfNew,
  evaluateRule,
  canonicalRuleType,
  alertTypeFor,
  parseChannels,
  type RuleLike,
} from "@/lib/alerts/engine";
import {
  ProviderFailure,
  type MonitoringProvider,
  type ProviderErrorClass,
  resolveProvider,
} from "./providers";
import type { AlertEvaluationContext, NormalizedObservation } from "./types";

export { evaluateRule, canonicalRuleType };
export { listProviders, getProvider, resolveProvider } from "./providers";

export type MonitoringResult = {
  ok: boolean;
  productsChecked: number;
  observationsRecorded: number;
  alertsFired: number;
  checkedSources: number;
  errors: string[];
  message: string;
  jobId?: string;
  failureClasses?: Partial<Record<ProviderErrorClass, number>>;
};

export type MonitoringOptions = { userId?: string };

function classify(provider: MonitoringProvider, err: unknown): ProviderErrorClass {
  try {
    return provider.classifyError(err);
  } catch {
    return "UNKNOWN";
  }
}

export async function runMonitoringCycle(options: MonitoringOptions = {}): Promise<MonitoringResult> {
  const db = getDb();
  const jobId = createId("job");
  const startedAt = new Date();
  const result: MonitoringResult = {
    ok: true,
    productsChecked: 0,
    observationsRecorded: 0,
    alertsFired: 0,
    checkedSources: 0,
    errors: [],
    message: "",
    jobId,
    failureClasses: {},
  };

  await db.insert(jobRuns).values({
    id: jobId,
    jobType: "monitoring_cycle",
    status: "running",
    payloadJson: JSON.stringify({ scope: options.userId ? "user" : "all" }),
    attemptCount: 1,
    maxAttempts: 3,
    startedAt,
    createdAt: startedAt,
  });

  try {
    const rows = await db
      .select({ source: productSources, product: products })
      .from(productSources)
      .innerJoin(products, eq(productSources.productId, products.id))
      .where(and(eq(productSources.isEnabled, true), eq(products.isActive, true), eq(products.isMonitored, true)))
      .orderBy(asc(productSources.createdAt));

    let candidates = rows;

    if (options.userId) {
      const tracked = await db
        .select({ productId: watchlistItems.productId, paused: watchlistItems.isPaused })
        .from(watchlistItems)
        .where(eq(watchlistItems.userId, options.userId));
      const activeIds = new Set(tracked.filter((t) => !t.paused).map((t) => t.productId));
      candidates = candidates.filter((r) => activeIds.has(r.product.id));
    }

    const seenProducts = new Set<string>();

    for (const { source, product } of candidates) {
      result.checkedSources += 1;
      const provider = resolveProvider(source);
      if (!provider.enabled) {
        result.errors.push(`${product.title}: provider "${provider.id}" is disabled`);
        result.failureClasses!.UNSUPPORTED = (result.failureClasses!.UNSUPPORTED ?? 0) + 1;
        continue;
      }

      const [obsCount] = await db
        .select({ value: count() })
        .from(priceHistory)
        .where(eq(priceHistory.sourceId, source.id));
      const tick = obsCount?.value ?? 0;

      let observation: NormalizedObservation | null = null;
      try {
        observation = await provider.fetchObservation({
          source: {
            id: source.id,
            productId: product.id,
            sourceUrl: source.sourceUrl,
            sourceType: source.sourceType,
            providerId: source.providerId,
            externalProductId: source.externalProductId,
            metadataJson: source.metadataJson,
          },
          product: {
            id: product.id,
            title: product.title,
            brand: product.brand,
            imageUrl: product.imageUrl,
            currentPrice: product.currentPrice,
            currency: product.currency,
          },
          tick,
        });
        if (!observation) {
          throw new ProviderFailure("Provider returned no observation", "PARSE");
        }
      } catch (err) {
        const errorClass = classify(provider, err);
        const message = err instanceof Error ? err.message : String(err);
        result.failureClasses![errorClass] = (result.failureClasses![errorClass] ?? 0) + 1;
        result.errors.push(`${product.title} [${errorClass}]: ${message}`);
        result.ok = false;

        // A provider failure NEVER becomes an out-of-stock observation.
        await db
          .update(productSources)
          .set({
            lastCheckedAt: new Date(),
            lastError: `${errorClass}: ${message}`.slice(0, 500),
            failureCount: (source.failureCount ?? 0) + 1,
            updatedAt: new Date(),
          })
          .where(eq(productSources.id, source.id));

        if (source.retailerId) {
          await db
            .update(retailers)
            .set({ healthStatus: "degraded", lastError: `${errorClass}: ${message}`.slice(0, 500), updatedAt: new Date() })
            .where(eq(retailers.id, source.retailerId));
        }
        continue;
      }

      // Previous observation, before this one is written.
      const [previous] = await db
        .select({ price: priceHistory.price, availabilityStatus: priceHistory.availabilityStatus })
        .from(priceHistory)
        .where(eq(priceHistory.productId, product.id))
        .orderBy(desc(priceHistory.observedAt))
        .limit(1);

      const observedAt = observation.observedAt ?? new Date();
      await db.insert(priceHistory).values({
        id: createId("obs"),
        productId: product.id,
        sourceId: source.id,
        price: observation.price,
        currency: observation.currency,
        availabilityStatus: observation.availabilityStatus,
        rawPayloadJson: observation.raw ? JSON.stringify(observation.raw) : null,
        observedAt,
      });
      result.observationsRecorded += 1;

      const changed =
        !previous ||
        previous.price !== observation.price ||
        previous.availabilityStatus !== observation.availabilityStatus;

      await db
        .update(products)
        .set({
          currentPrice: observation.price,
          currency: observation.currency,
          availabilityStatus: observation.availabilityStatus,
          lastCheckedAt: observedAt,
          ...(changed ? { lastChangeAt: observedAt } : {}),
          updatedAt: new Date(),
        })
        .where(eq(products.id, product.id));

      await db
        .update(productSources)
        .set({
          lastCheckedAt: observedAt,
          lastSuccessAt: observedAt,
          lastError: null,
          failureCount: 0,
          updatedAt: new Date(),
        })
        .where(eq(productSources.id, source.id));

      if (source.retailerId) {
        await db
          .update(retailers)
          .set({ healthStatus: "healthy", lastSuccessAt: observedAt, lastError: null, updatedAt: new Date() })
          .where(eq(retailers.id, source.retailerId));
      }

      if (!seenProducts.has(product.id)) {
        seenProducts.add(product.id);
        result.productsChecked += 1;
      }

      // ---- Detection step (separate from delivery) ----
      const ctx: AlertEvaluationContext = {
        productId: product.id,
        previous: previous ? { price: previous.price, availabilityStatus: previous.availabilityStatus } : null,
        current: { price: observation.price, availabilityStatus: observation.availabilityStatus },
      };

      const rules = await db
        .select()
        .from(alertRules)
        .where(and(eq(alertRules.productId, product.id), eq(alertRules.isActive, true)));

      for (const rule of rules) {
        const evalResult = evaluateRule(rule as RuleLike, ctx);
        if (!evalResult.triggered) continue;

        const type = alertTypeFor(rule.ruleType);
        const title =
          type === "RESTOCK"
            ? `${product.title} is back in stock`
            : type === "PRICE_BELOW_TARGET"
              ? `${product.title} hit your target price`
              : `${product.title} price changed`;

        const alertId = await createAlertIfNew({
          userId: rule.userId,
          productId: product.id,
          ruleId: rule.id,
          type,
          severity: type === "RESTOCK" ? "warning" : "info",
          title,
          message: evalResult.reason,
          payload: {
            ruleType: canonicalRuleType(rule.ruleType),
            ruleId: rule.id,
            productId: product.id,
            previousPrice: previous?.price ?? null,
            currentPrice: observation.price,
            previousAvailability: previous?.availabilityStatus ?? null,
            currentAvailability: observation.availabilityStatus,
            sourceId: source.id,
            providerId: provider.id,
            attribution: provider.attribution,
            ...(provider.isDemo ? { demoData: true } : {}),
          },
          channels: parseChannels(rule.channels),
          cooldownMinutes: rule.cooldownMinutes ?? 60,
          now: observedAt,
        });

        if (alertId) {
          result.alertsFired += 1;
          await db.update(alertRules).set({ lastTriggeredAt: observedAt }).where(eq(alertRules.id, rule.id));
        }
      }
    }

    result.message = result.errors.length
      ? `Checked ${result.checkedSources} sources, recorded ${result.observationsRecorded} observations, ${result.errors.length} failed.`
      : `Checked ${result.checkedSources} sources, recorded ${result.observationsRecorded} observations, fired ${result.alertsFired} alerts.`;

    await db
      .update(jobRuns)
      .set({
        status: result.ok ? "success" : "partial",
        finishedAt: new Date(),
        resultJson: JSON.stringify({
          productsChecked: result.productsChecked,
          checkedSources: result.checkedSources,
          observationsRecorded: result.observationsRecorded,
          alertsFired: result.alertsFired,
          failureClasses: result.failureClasses,
          message: result.message,
        }),
        error: result.errors.length ? result.errors.slice(0, 5).join("; ").slice(0, 900) : null,
      })
      .where(eq(jobRuns.id, jobId));

    return result;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await db
      .update(jobRuns)
      .set({ status: "failed", finishedAt: new Date(), error: message.slice(0, 900) })
      .where(eq(jobRuns.id, jobId));
    return { ...result, ok: false, message, errors: [...result.errors, message] };
  }
}
