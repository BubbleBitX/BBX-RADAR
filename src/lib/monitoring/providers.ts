import type { NormalizedObservation } from "./types";

/** Supported provider operations. Every adapter must declare these. */
export type ProviderOperation = "price" | "availability";

/** Failure classes. A failure is never treated as out-of-stock. */
export type ProviderErrorClass =
  | "AUTH"
  | "RATE_LIMIT"
  | "NOT_FOUND"
  | "BLOCKED"
  | "TIMEOUT"
  | "NETWORK"
  | "PARSE"
  | "UNSUPPORTED"
  | "UNKNOWN";

export type ProviderHealth = {
  status: "healthy" | "degraded" | "disabled";
  detail: string;
};

export type ProviderSource = {
  id: string;
  productId: string;
  sourceUrl: string;
  sourceType: string;
  providerId: string;
  externalProductId: string | null;
  metadataJson: string | null;
};

export type ProviderProduct = {
  id: string;
  title: string;
  brand: string | null;
  imageUrl: string | null;
  currentPrice: number | null;
  currency: string;
};

export type ProviderInput = {
  source: ProviderSource;
  product: ProviderProduct;
  /** Deterministic counter: number of observations already stored for this product. */
  tick: number;
};

/**
 * The source adapter contract. Every provider declares identity, auth
 * requirements, supported operations, coverage, rate limits, normalization,
 * error handling, attribution, and health.
 */
export interface MonitoringProvider {
  id: string;
  name: string;
  /** True only for fixtures used in dev/tests. Never labelled as a live retailer. */
  isDemo: boolean;
  authRequired: boolean;
  authEnvVars: string[];
  supportedOperations: ProviderOperation[];
  countries: string[];
  rateLimit: { requestsPerMinute: number; note: string };
  attribution: string;
  enabled: boolean;
  isConfigured(): boolean;
  health(): ProviderHealth;
  fetchObservation(input: ProviderInput): Promise<NormalizedObservation | null>;
  /** Map a provider/network failure into a stable failure class. */
  classifyError(err: unknown): ProviderErrorClass;
}

export class ProviderFailure extends Error {
  readonly errorClass: ProviderErrorClass;
  constructor(message: string, errorClass: ProviderErrorClass) {
    super(message);
    this.name = "ProviderFailure";
    this.errorClass = errorClass;
  }
}

function parseMeta(raw: string | null): Record<string, unknown> {
  if (!raw) return {};
  try {
    const v = JSON.parse(raw);
    return v && typeof v === "object" ? (v as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function asNumber(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim()) {
    const n = Number(v);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

export function normalizeAvailability(v: unknown): NormalizedObservation["availabilityStatus"] {
  const s = String(v ?? "").toLowerCase().trim();
  if (["in_stock", "instock", "in stock", "available", "true", "1"].includes(s)) return "in_stock";
  if (["out_of_stock", "outofstock", "out of stock", "sold_out", "soldout", "sold out", "false", "0"].includes(s)) {
    return "out_of_stock";
  }
  if (["preorder", "pre_order", "pre-order"].includes(s)) return "preorder";
  if (["discontinued"].includes(s)) return "discontinued";
  // Anything unrecognised is UNKNOWN - never silently "out of stock".
  return "unknown";
}

/**
 * Demo provider. Deterministic, offline, and explicitly labelled as demo data.
 * It exists so the pipeline is testable without fabricating live retailer data.
 */
export const demoProvider: MonitoringProvider = {
  id: "demo",
  name: "Demo Provider (fixture data)",
  isDemo: true,
  authRequired: false,
  authEnvVars: [],
  supportedOperations: ["price", "availability"],
  countries: ["*"],
  rateLimit: { requestsPerMinute: 600, note: "Local fixture, no network calls." },
  attribution: "Synthetic demo data generated locally. Not a live retailer.",
  get enabled() {
    return process.env.MONITORING_DEMO_DISABLED !== "true";
  },
  isConfigured() {
    return this.enabled;
  },
  health() {
    return this.enabled
      ? { status: "healthy", detail: "Demo fixtures available (not live retailer data)." }
      : { status: "disabled", detail: "Disabled by MONITORING_DEMO_DISABLED." };
  },
  classifyError(err) {
    if (err instanceof ProviderFailure) return err.errorClass;
    return "UNKNOWN";
  },
  async fetchObservation({ source, product, tick }) {
    if (!source.sourceUrl.startsWith("demo://")) {
      throw new ProviderFailure("Demo provider received a non-demo source URL", "UNSUPPORTED");
    }
    const meta = parseMeta(source.metadataJson);
    const base = asNumber(meta.demoBasePrice) ?? product.currentPrice ?? 100;
    const script = Array.isArray(meta.demoScript) ? (meta.demoScript as Array<Record<string, unknown>>) : null;
    const seq = Array.isArray(meta.demoPriceSequence)
      ? (meta.demoPriceSequence as unknown[]).map(asNumber).filter((n): n is number => n !== null)
      : null;

    let price: number;
    let availabilityStatus: NormalizedObservation["availabilityStatus"];

    if (script && script.length > 0) {
      const step = script[tick % script.length];
      price = asNumber(step.price) ?? base;
      availabilityStatus = normalizeAvailability(step.availability ?? "in_stock");
    } else if (asNumber(meta.demoPrice) !== null) {
      price = asNumber(meta.demoPrice)!;
      availabilityStatus = normalizeAvailability(meta.demoAvailability ?? "in_stock");
    } else if (seq && seq.length > 0) {
      price = seq[tick % seq.length];
      availabilityStatus = normalizeAvailability(meta.demoAvailability ?? "in_stock");
    } else {
      const deltas = [0, -0.03, -0.07, -0.02, 0.01];
      price = Math.max(1, Number((base * (1 + deltas[tick % deltas.length])).toFixed(2)));
      availabilityStatus = normalizeAvailability(meta.demoAvailability ?? "in_stock");
    }

    return {
      sourceProductId: source.externalProductId ?? source.id,
      sourceUrl: source.sourceUrl,
      title: product.title,
      brand: product.brand,
      imageUrl: product.imageUrl,
      price: Number(price.toFixed(2)),
      currency: product.currency || "USD",
      availabilityStatus,
      raw: { provider: "demo", tick, demo: true },
      observedAt: new Date(),
    };
  },
};

const PRIVATE_HOST_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^169\.254\./,
  /^0\./,
  /^\[?::1\]?$/,
  /\.internal$/i,
  /\.local$/i,
];

/**
 * SSRF guard: only HTTPS/HTTP to explicitly allowlisted public hosts.
 * No arbitrary URL fetching, no private networks, no redirects.
 */
export function assertSafeSourceUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new ProviderFailure("Source URL is not a valid absolute URL", "UNSUPPORTED");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new ProviderFailure(`Unsupported URL protocol: ${url.protocol}`, "UNSUPPORTED");
  }
  if (url.username || url.password) {
    throw new ProviderFailure("Credentials in source URLs are not allowed", "UNSUPPORTED");
  }
  const host = url.hostname.toLowerCase();
  for (const pattern of PRIVATE_HOST_PATTERNS) {
    if (pattern.test(host)) {
      throw new ProviderFailure("Source host is not a public destination", "BLOCKED");
    }
  }
  const allowed = (process.env.MONITORING_ALLOWED_HOSTS ?? "")
    .split(",")
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);
  if (allowed.length === 0) {
    throw new ProviderFailure("No allowed monitoring hosts are configured", "UNSUPPORTED");
  }
  const permitted = allowed.some((a) => host === a || host.endsWith(`.${a}`));
  if (!permitted) {
    throw new ProviderFailure(`Host ${host} is not on the monitoring allowlist`, "BLOCKED");
  }
  return url;
}

/**
 * JSON endpoint provider for authorized, allowlisted feeds only.
 * Requires explicit host allowlisting (MONITORING_ALLOWED_HOSTS).
 */
export const jsonEndpointProvider: MonitoringProvider = {
  id: "json_endpoint",
  name: "Authorized JSON Endpoint",
  isDemo: false,
  authRequired: false,
  authEnvVars: ["MONITORING_ALLOWED_HOSTS"],
  supportedOperations: ["price", "availability"],
  countries: ["*"],
  rateLimit: { requestsPerMinute: 10, note: "Conservative default; respect upstream terms." },
  attribution: "Source URL provided by the customer; data attributed to that endpoint.",
  get enabled() {
    return (process.env.MONITORING_ALLOWED_HOSTS ?? "").trim().length > 0;
  },
  isConfigured() {
    return this.enabled;
  },
  health() {
    return this.enabled
      ? { status: "healthy", detail: "Allowlisted endpoints configured." }
      : { status: "disabled", detail: "Set MONITORING_ALLOWED_HOSTS to enable." };
  },
  classifyError(err) {
    if (err instanceof ProviderFailure) return err.errorClass;
    const msg = String((err as Error)?.message ?? err).toLowerCase();
    if (msg.includes("timeout") || msg.includes("aborted")) return "TIMEOUT";
    if (msg.includes("401") || msg.includes("403")) return "AUTH";
    if (msg.includes("429")) return "RATE_LIMIT";
    if (msg.includes("404")) return "NOT_FOUND";
    if (msg.includes("json") || msg.includes("parse")) return "PARSE";
    if (msg.includes("fetch") || msg.includes("network") || msg.includes("enotfound")) return "NETWORK";
    return "UNKNOWN";
  },
  async fetchObservation({ source, product }) {
    const url = assertSafeSourceUrl(source.sourceUrl);
    const res = await fetch(url, {
      headers: { accept: "application/json", "user-agent": "BUBBLEBITX-RADAR/1.0 (+monitoring)" },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      throw new ProviderFailure(`HTTP ${res.status} from source`, res.status === 429 ? "RATE_LIMIT" : res.status >= 500 ? "NETWORK" : "AUTH");
    }
    let data: Record<string, unknown>;
    try {
      data = (await res.json()) as Record<string, unknown>;
    } catch {
      throw new ProviderFailure("Source did not return valid JSON", "PARSE");
    }
    const price = asNumber(data.price ?? data.currentPrice ?? data.amount);
    if (price === null) {
      throw new ProviderFailure("Source response did not include a price", "PARSE");
    }
    return {
      sourceProductId: source.externalProductId ?? source.id,
      sourceUrl: source.sourceUrl,
      title: product.title,
      brand: product.brand,
      imageUrl: product.imageUrl,
      price: Number(price.toFixed(2)),
      currency: String(data.currency ?? product.currency ?? "USD"),
      availabilityStatus: normalizeAvailability(data.availability ?? data.inStock ?? "unknown"),
      raw: data,
      observedAt: new Date(),
    };
  },
};

/** Manual sources cannot be checked automatically; they never fabricate data. */
export const manualProvider: MonitoringProvider = {
  id: "manual",
  name: "Manual Entry",
  isDemo: false,
  authRequired: false,
  authEnvVars: [],
  supportedOperations: [],
  countries: ["*"],
  rateLimit: { requestsPerMinute: 0, note: "No automated checks." },
  attribution: "Customer-entered values.",
  enabled: false,
  isConfigured() {
    return false;
  },
  health() {
    return { status: "disabled", detail: "Manual sources are not automatically monitored." };
  },
  classifyError() {
    return "UNSUPPORTED";
  },
  async fetchObservation() {
    throw new ProviderFailure("Manual source cannot be checked automatically", "UNSUPPORTED");
  },
};

const PROVIDERS: MonitoringProvider[] = [demoProvider, jsonEndpointProvider, manualProvider];

export function listProviders(): MonitoringProvider[] {
  return PROVIDERS;
}

export function getProvider(id: string): MonitoringProvider | undefined {
  return PROVIDERS.find((p) => p.id === id);
}

export function resolveProvider(source: { providerId?: string | null; sourceType?: string | null; sourceUrl: string }): MonitoringProvider {
  if (source.providerId) {
    const found = getProvider(source.providerId);
    if (found) return found;
  }
  const type = (source.sourceType ?? "").toUpperCase();
  if (type === "DEMO" || source.sourceUrl.startsWith("demo://")) return demoProvider;
  if (type === "JSON_ENDPOINT" || source.sourceUrl.startsWith("http")) return jsonEndpointProvider;
  return manualProvider;
}
