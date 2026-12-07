"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Search, Plus, Check, Sparkles } from "lucide-react";

type CatalogProduct = {
  id: string;
  title: string;
  brand: string | null;
  category: string | null;
  imageUrl: string | null;
  currentPrice: number | null;
  currency: string;
  availabilityStatus: string;
  canonicalUrl: string | null;
};

type Watchlist = { id: string; name: string; isDefault: boolean };

type Props = {
  userId: string;
  mode: "shopping" | "reseller";
  catalog: CatalogProduct[];
  trackedIds: string[];
  watchlists: Watchlist[];
  categories: string[];
  query: string;
  category: string;
};

const DEMO_FIXTURES = [
  {
    slug: "aurora-headphones",
    title: "Aurora Wireless Headphones (demo fixture)",
    brand: "Aurora Audio",
    category: "Audio",
    price: 249,
    script: [
      { price: 249, availability: "in_stock" },
      { price: 199, availability: "in_stock" },
      { price: 179, availability: "out_of_stock" },
      { price: 179, availability: "in_stock" },
    ],
  },
  {
    slug: "trail-runner-12",
    title: "Trail Runner GTX 12 (demo fixture)",
    brand: "Northline",
    category: "Footwear",
    price: 180,
    script: [
      { price: 180, availability: "in_stock" },
      { price: 180, availability: "in_stock" },
      { price: 145, availability: "in_stock" },
      { price: 145, availability: "in_stock" },
    ],
  },
  {
    slug: "studio-desk-lamp",
    title: "Studio Desk Lamp (demo fixture)",
    brand: "Hearth",
    category: "Home",
    price: 120,
    script: [
      { price: 120, availability: "in_stock" },
      { price: 120, availability: "in_stock" },
      { price: 120, availability: "in_stock" },
      { price: 95, availability: "in_stock" },
    ],
  },
  {
    slug: "espresso-press",
    title: "Compact Espresso Press (demo fixture)",
    brand: "Morning Lab",
    category: "Kitchen",
    price: 89,
    script: [
      { price: 89, availability: "out_of_stock" },
      { price: 89, availability: "out_of_stock" },
      { price: 84, availability: "in_stock" },
      { price: 84, availability: "in_stock" },
    ],
  },
];

function money(value: number | null, currency = "USD") {
  if (value === null) return "—";
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(value);
  } catch {
    return `${value.toFixed(2)} ${currency}`;
  }
}

export default function DiscoverClient({
  userId,
  mode,
  catalog,
  trackedIds,
  watchlists,
  categories,
  query,
  category,
}: Props) {
  const router = useRouter();
  const [tracked, setTracked] = useState<string[]>(trackedIds);
  const [target, setTarget] = useState(watchlists.find((w) => w.isDefault)?.id ?? watchlists[0]?.id ?? "");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [search, setSearch] = useState(query);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return catalog;
    return catalog.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        (p.brand ?? "").toLowerCase().includes(q) ||
        (p.category ?? "").toLowerCase().includes(q),
    );
  }, [catalog, search]);

  async function ensureWatchlist(): Promise<string> {
    if (target) return target;
    const res = await fetch("/api/watchlists", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: mode === "reseller" ? "Sourcing shortlist" : "My Watchlist" }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error(data?.error?.message || "Could not create a watchlist");
    const id = data?.data?.watchlist?.id as string | undefined;
    if (!id) throw new Error("Could not create a watchlist");
    setTarget(id);
    return id;
  }

  async function addProduct(payload: Record<string, unknown>, key: string) {
    setBusy(key);
    setError(null);
    setNotice(null);
    try {
      const watchlistId = await ensureWatchlist();
      const res = await fetch(`/api/watchlists/${watchlistId}/items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error?.message || "Could not track product");
      const productId = data?.data?.item?.productId as string | undefined;
      if (productId) setTracked((prev) => Array.from(new Set([...prev, productId])));
      setNotice("Added to tracking");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not track product");
    } finally {
      setBusy(null);
    }
  }

  async function trackExisting(product: CatalogProduct) {
    await addProduct(
      {
        title: product.title,
        url: product.canonicalUrl ?? undefined,
        brand: product.brand ?? undefined,
        category: product.category ?? undefined,
        currentPrice: product.currentPrice ?? undefined,
        currency: product.currency,
        availability: product.availabilityStatus,
        source: "MANUAL",
      },
      product.id,
    );
  }

  async function addDemo(fixture: (typeof DEMO_FIXTURES)[number]) {
    await addProduct(
      {
        title: fixture.title,
        url: `demo://${userId}/${fixture.slug}`,
        brand: fixture.brand,
        category: fixture.category,
        currentPrice: fixture.price,
        currency: "USD",
        availability: fixture.script[0].availability,
        source: "DEMO",
        demoScript: fixture.script,
      },
      `demo-${fixture.slug}`,
    );
  }

  return (
    <div className="space-y-6">
      {error && <p className="rounded-lg border border-danger/20 bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}
      {notice && <p className="rounded-lg border border-success/20 bg-success-soft px-3 py-2 text-sm text-success">{notice}</p>}

      <section className="panel p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold">Search the catalog</h2>
            <p className="text-sm text-muted">
              {mode === "reseller"
                ? "Scan the catalog for sourcing candidates, then shortlist what is worth watching."
                : "Look up a product by name or brand, then add it to a watchlist."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative">
              <span className="sr-only">Search products</span>
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
              <input
                className="input w-44 pl-9"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search products"
              />
            </label>
            <form action="/dashboard/discover" className="flex gap-2">
              <input type="hidden" name="q" value={search} />
              <select className="input w-32" name="category" defaultValue={category} aria-label="Category">
                <option value="all">All categories</option>
                {categories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <button className="btn btn-secondary" type="submit">Filter</button>
            </form>
            {watchlists.length > 0 && (
              <label className="text-xs text-muted">
                <span className="sr-only">Target watchlist</span>
                <select className="input w-40" value={target} onChange={(e) => setTarget(e.target.value)}>
                  {watchlists.map((w) => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
              </label>
            )}
          </div>
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-center gap-2">
          <Sparkles size={16} className="text-signal" />
          <h2 className="font-display text-lg font-semibold">Demo fixtures</h2>
          <span className="badge badge-warn">Simulated data</span>
        </div>
        <p className="mb-4 max-w-3xl text-sm text-muted">
          These are deterministic test fixtures, not live retailer data. They let you exercise monitoring, change
          detection, and alerts end to end before a real permitted source is connected.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          {DEMO_FIXTURES.map((fixture) => (
            <div key={fixture.slug} className="panel flex items-start justify-between gap-3 p-4">
              <div>
                <p className="text-sm font-medium text-ink">{fixture.title}</p>
                <p className="text-xs text-muted">{fixture.brand} · {fixture.category} · from {money(fixture.price)}</p>
              </div>
              <button
                className="btn btn-secondary shrink-0 px-3 py-1.5 text-xs"
                disabled={busy === `demo-${fixture.slug}`}
                onClick={() => addDemo(fixture)}
              >
                <Plus size={13} /> Add
              </button>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-3 font-display text-lg font-semibold">Catalog</h2>
        {filtered.length === 0 ? (
          <div className="panel px-5 py-12 text-center text-sm text-muted">
            No catalog products match this search yet. Add your own from a watchlist.
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((product) => {
              const isTracked = tracked.includes(product.id);
              return (
                <div key={product.id} className="panel flex flex-col justify-between gap-3 p-4">
                  <div>
                    <p className="text-sm font-medium text-ink">{product.title}</p>
                    <p className="text-xs text-muted">
                      {[product.brand, product.category].filter(Boolean).join(" · ") || "Uncategorised"}
                    </p>
                    <div className="mt-2 flex items-center gap-2 text-sm">
                      <span className="font-medium text-ink">{money(product.currentPrice, product.currency)}</span>
                      <span className="badge badge-neutral">{product.availabilityStatus.replaceAll("_", " ")}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {isTracked ? (
                      <span className="inline-flex items-center gap-1 text-xs text-success"><Check size={14} /> Tracking</span>
                    ) : (
                      <button
                        className="btn btn-primary px-3 py-1.5 text-xs"
                        onClick={() => trackExisting(product)}
                        disabled={busy === product.id}
                      >
                        <Plus size={13} /> {mode === "reseller" ? "Shortlist" : "Track"}
                      </button>
                    )}
                    <Link href={`/dashboard/products/${product.id}`} className="btn btn-ghost px-2 py-1 text-xs">Details</Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
