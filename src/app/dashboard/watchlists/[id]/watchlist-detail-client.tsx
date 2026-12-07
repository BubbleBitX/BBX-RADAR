"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Pause, Play, Trash2, ArrowRightLeft } from "lucide-react";

type Product = {
  id: string;
  title: string;
  canonicalUrl: string | null;
  brand: string | null;
  category: string | null;
  imageUrl: string | null;
  currentPrice: number | null;
  msrpPrice: number | null;
  currency: string;
  availabilityStatus: string;
  isActive: boolean;
};

type Item = {
  id: string;
  watchlistId: string;
  productId: string;
  notes: string | null;
  priority: number;
  desiredPrice: number | null;
  notifyOnPriceDrop: boolean;
  notifyOnRestock: boolean;
  isPaused: boolean;
  createdAt: string;
  product: Product;
};

type Rule = {
  id: string;
  productId: string | null;
  ruleType: string;
  threshold: string | null;
  isActive: boolean;
  channels: string;
  cooldownMinutes: number;
  createdAt: string;
};

type WatchlistOption = { id: string; name: string; isDefault: boolean };

type Props = {
  watchlist: { id: string; name: string; description: string | null; isDefault: boolean };
  allWatchlists: WatchlistOption[];
  items: Item[];
  rules: Rule[];
};

const RULE_OPTIONS = [
  { value: "price_below", label: "Price at or below target" },
  { value: "price_drop_pct", label: "Price drops by percent" },
  { value: "back_in_stock", label: "Back in stock" },
  { value: "availability", label: "Availability equals" },
  { value: "any_price_drop", label: "Any price drop" },
];

function formatPrice(value: number | null, currency = "USD") {
  if (value === null) return "No price yet";
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(value);
  } catch {
    return `${value.toFixed(2)} ${currency}`;
  }
}

function availabilityLabel(value: string) {
  return value.replaceAll("_", " ");
}

export default function WatchlistDetailClient({ watchlist, allWatchlists, items, rules }: Props) {
  const router = useRouter();
  const [rows, setRows] = useState(items);
  const [ruleRows, setRuleRows] = useState(rules);
  const [name, setName] = useState(watchlist.name);
  const [description, setDescription] = useState(watchlist.description ?? "");
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [addOpen, setAddOpen] = useState(items.length === 0);
  const [form, setForm] = useState({
    title: "",
    url: "",
    brand: "",
    category: "",
    currentPrice: "",
    currency: "USD",
    availability: "unknown",
    source: "MANUAL",
    notes: "",
    desiredPrice: "",
  });
  const [ruleDraft, setRuleDraft] = useState({
    productId: items[0]?.productId ?? "",
    ruleType: "price_below",
    threshold: "",
    channels: "in_app",
    cooldownMinutes: "60",
  });

  function flash(kind: "ok" | "err", text: string) {
    setMessage({ kind, text });
  }

  async function call(url: string, init: RequestInit) {
    const res = await fetch(url, {
      ...init,
      headers: { "Content-Type": "application/json", ...(init.headers ?? {}) },
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error(data?.error?.message || "Request failed");
    return data?.data;
  }

  async function saveWatchlist(e: React.FormEvent) {
    e.preventDefault();
    setBusy("save");
    try {
      await call(`/api/watchlists/${watchlist.id}`, {
        method: "PATCH",
        body: JSON.stringify({ name: name.trim(), description: description.trim() || null }),
      });
      flash("ok", "Watchlist updated");
      router.refresh();
    } catch (e) {
      flash("err", e instanceof Error ? e.message : "Update failed");
    } finally {
      setBusy(null);
    }
  }

  async function makeDefault() {
    setBusy("default");
    try {
      await call(`/api/watchlists/${watchlist.id}`, { method: "PATCH", body: JSON.stringify({ isDefault: true }) });
      flash("ok", "Default watchlist updated");
      router.refresh();
    } catch (e) {
      flash("err", e instanceof Error ? e.message : "Update failed");
    } finally {
      setBusy(null);
    }
  }

  async function addItem(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title.trim()) return;
    setBusy("add");
    try {
      const data = await call(`/api/watchlists/${watchlist.id}/items`, {
        method: "POST",
        body: JSON.stringify({
          title: form.title.trim(),
          url: form.url.trim() || undefined,
          brand: form.brand.trim() || undefined,
          category: form.category.trim() || undefined,
          currentPrice: form.currentPrice === "" ? undefined : Number(form.currentPrice),
          currency: form.currency || "USD",
          availability: form.availability,
          source: form.source,
          notes: form.notes.trim() || undefined,
          desiredPrice: form.desiredPrice === "" ? undefined : Number(form.desiredPrice),
        }),
      });
      if (data?.item) {
        setRows((prev) => [{ ...data.item, createdAt: data.item.createdAt }, ...prev]);
        if (!ruleDraft.productId) setRuleDraft((d) => ({ ...d, productId: data.item.productId }));
      }
      setForm({ title: "", url: "", brand: "", category: "", currentPrice: "", currency: "USD", availability: "unknown", source: "MANUAL", notes: "", desiredPrice: "" });
      setAddOpen(false);
      flash("ok", "Product added");
      router.refresh();
    } catch (e) {
      flash("err", e instanceof Error ? e.message : "Could not add product");
    } finally {
      setBusy(null);
    }
  }

  async function updateItem(item: Item, patch: Record<string, unknown>) {
    setBusy(`item-${item.id}`);
    try {
      const data = await call(`/api/watchlists/${watchlist.id}/items/${item.id}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
      if (patch.watchlistId) {
        setRows((prev) => prev.filter((r) => r.id !== item.id));
        flash("ok", "Product moved to another watchlist");
      } else if (data?.item) {
        setRows((prev) => prev.map((r) => (r.id === item.id ? { ...r, ...data.item } : r)));
      }
      router.refresh();
    } catch (e) {
      flash("err", e instanceof Error ? e.message : "Update failed");
    } finally {
      setBusy(null);
    }
  }

  async function removeItem(item: Item) {
    if (!confirm(`Stop tracking "${item.product.title}"?`)) return;
    setBusy(`item-${item.id}`);
    try {
      await call(`/api/watchlists/${watchlist.id}/items/${item.id}`, { method: "DELETE" });
      setRows((prev) => prev.filter((r) => r.id !== item.id));
      flash("ok", "Product removed");
      router.refresh();
    } catch (e) {
      flash("err", e instanceof Error ? e.message : "Remove failed");
    } finally {
      setBusy(null);
    }
  }

  async function createRule(e: React.FormEvent) {
    e.preventDefault();
    if (!ruleDraft.productId) {
      flash("err", "Select a product first");
      return;
    }
    setBusy("rule");
    try {
      const data = await call("/api/alert-rules", {
        method: "POST",
        body: JSON.stringify({
          productId: ruleDraft.productId,
          ruleType: ruleDraft.ruleType,
          threshold: ruleDraft.threshold === "" ? null : Number(ruleDraft.threshold),
          channels: ruleDraft.channels,
          cooldownMinutes: Number(ruleDraft.cooldownMinutes) || 60,
          watchlistId: watchlist.id,
        }),
      });
      if (data?.rule) setRuleRows((prev) => [{ ...data.rule, createdAt: data.rule.createdAt }, ...prev]);
      setRuleDraft((d) => ({ ...d, threshold: "" }));
      flash("ok", "Alert rule created");
      router.refresh();
    } catch (e) {
      flash("err", e instanceof Error ? e.message : "Could not create rule");
    } finally {
      setBusy(null);
    }
  }

  async function toggleRule(rule: Rule) {
    setBusy(`rule-${rule.id}`);
    try {
      const data = await call(`/api/alert-rules/${rule.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !rule.isActive }),
      });
      if (data?.rule) setRuleRows((prev) => prev.map((r) => (r.id === rule.id ? { ...r, ...data.rule } : r)));
    } catch (e) {
      flash("err", e instanceof Error ? e.message : "Update failed");
    } finally {
      setBusy(null);
    }
  }

  async function deleteRule(rule: Rule) {
    setBusy(`rule-${rule.id}`);
    try {
      await call(`/api/alert-rules/${rule.id}`, { method: "DELETE" });
      setRuleRows((prev) => prev.filter((r) => r.id !== rule.id));
    } catch (e) {
      flash("err", e instanceof Error ? e.message : "Delete failed");
    } finally {
      setBusy(null);
    }
  }

  async function runMonitoring() {
    setBusy("run");
    try {
      const data = await call("/api/monitoring/run", { method: "POST", body: "{}" });
      const result = data?.result;
      flash(
        result?.ok ? "ok" : "err",
        result?.message ?? "Monitoring run finished",
      );
      router.refresh();
    } catch (e) {
      flash("err", e instanceof Error ? e.message : "Monitoring run failed");
    } finally {
      setBusy(null);
    }
  }

  const moveTargets = allWatchlists.filter((w) => w.id !== watchlist.id);
  const productById = new Map(rows.map((r) => [r.productId, r.product]));

  return (
    <div className="space-y-6">
      {message && (
        <div
          className={`rounded-lg border px-4 py-3 text-sm ${
            message.kind === "ok" ? "border-success/30 bg-success-soft text-success" : "border-danger/30 bg-danger-soft text-danger"
          }`}
          role="status"
        >
          {message.text}
        </div>
      )}

      <section className="panel">
        <form onSubmit={saveWatchlist} className="grid gap-4 px-5 py-5 sm:grid-cols-[1fr_1.4fr_auto] sm:items-end">
          <label className="block">
            <span className="label">Name</span>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} required />
          </label>
          <label className="block">
            <span className="label">Description</span>
            <input className="input" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} placeholder="Optional" />
          </label>
          <div className="flex gap-2">
            <button className="btn btn-secondary" type="submit" disabled={busy === "save"}>Save</button>
            {!watchlist.isDefault && (
              <button className="btn btn-ghost" type="button" onClick={makeDefault} disabled={busy === "default"}>
                Make default
              </button>
            )}
          </div>
        </form>
      </section>

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <div className="space-y-6">
          <section className="panel">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
              <div>
                <h2 className="font-display text-lg font-semibold">Tracked products</h2>
                <p className="text-sm text-muted">{rows.length} item{rows.length === 1 ? "" : "s"}</p>
              </div>
              <div className="flex gap-2">
                <button className="btn btn-secondary px-3 py-1.5 text-xs" onClick={runMonitoring} disabled={busy === "run" || rows.length === 0}>
                  {busy === "run" ? "Running..." : "Run monitoring now"}
                </button>
                <button className="btn btn-primary px-3 py-1.5 text-xs" onClick={() => setAddOpen((v) => !v)}>
                  {addOpen ? "Close form" : "Add product"}
                </button>
              </div>
            </div>

            {rows.length === 0 ? (
              <div className="px-5 py-12 text-center text-sm text-muted">
                No products yet. Add one below, or browse <Link className="text-signal hover:underline" href="/dashboard/discover">Discover</Link>.
              </div>
            ) : (
              <ul className="divide-y divide-line">
                {rows.map((item) => (
                  <li key={item.id} className="px-5 py-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link href={`/dashboard/products/${item.product.id}`} className="truncate font-medium text-ink hover:text-signal">
                            {item.product.title}
                          </Link>
                          {item.isPaused && <span className="badge badge-warn">Paused</span>}
                          {item.product.availabilityStatus === "in_stock" && <span className="badge badge-success">In stock</span>}
                          {item.product.availabilityStatus === "out_of_stock" && <span className="badge badge-danger">Out of stock</span>}
                        </div>
                        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                          <span className="font-medium text-ink">{formatPrice(item.product.currentPrice, item.product.currency)}</span>
                          <span>{availabilityLabel(item.product.availabilityStatus)}</span>
                          {item.desiredPrice !== null && <span>Target {formatPrice(item.desiredPrice, item.product.currency)}</span>}
                          {item.product.brand && <span>{item.product.brand}</span>}
                          {item.product.canonicalUrl && (
                            <a href={item.product.canonicalUrl} target="_blank" rel="noreferrer noopener" className="text-info hover:underline">
                              Source
                            </a>
                          )}
                        </div>
                        {item.notes && <p className="mt-1 text-xs text-muted">{item.notes}</p>}
                      </div>
                      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                        <button
                          className="btn btn-ghost px-2 py-1 text-xs"
                          disabled={busy === `item-${item.id}`}
                          onClick={() => updateItem(item, { isPaused: !item.isPaused })}
                        >
                          {item.isPaused ? <Play size={13} /> : <Pause size={13} />}
                          {item.isPaused ? "Resume" : "Pause"}
                        </button>
                        {moveTargets.length > 0 && (
                          <label className="inline-flex items-center gap-1 text-xs text-muted">
                            <ArrowRightLeft size={13} />
                            <span className="sr-only">Move to watchlist</span>
                            <select
                              className="rounded-lg border border-line bg-white px-2 py-1 text-xs"
                              value=""
                              disabled={busy === `item-${item.id}`}
                              onChange={(e) => {
                                if (e.target.value) updateItem(item, { watchlistId: e.target.value });
                              }}
                            >
                              <option value="">Move…</option>
                              {moveTargets.map((w) => (
                                <option key={w.id} value={w.id}>{w.name}</option>
                              ))}
                            </select>
                          </label>
                        )}
                        <button
                          className="btn btn-ghost px-2 py-1 text-xs text-danger"
                          disabled={busy === `item-${item.id}`}
                          onClick={() => removeItem(item)}
                          aria-label={`Remove ${item.product.title}`}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {addOpen && (
              <form onSubmit={addItem} className="grid gap-4 border-t border-line px-5 py-5 sm:grid-cols-2">
                <label className="block sm:col-span-2">
                  <span className="label">Product title *</span>
                  <input className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required maxLength={300} />
                </label>
                <label className="block sm:col-span-2">
                  <span className="label">Product URL</span>
                  <input className="input" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="https://..." />
                  <span className="mt-1 block text-xs text-muted">Only approved, allowlisted sources can be monitored automatically.</span>
                </label>
                <label className="block">
                  <span className="label">Current price</span>
                  <input className="input" type="number" min="0" step="0.01" value={form.currentPrice} onChange={(e) => setForm({ ...form, currentPrice: e.target.value })} />
                </label>
                <label className="block">
                  <span className="label">Target price</span>
                  <input className="input" type="number" min="0" step="0.01" value={form.desiredPrice} onChange={(e) => setForm({ ...form, desiredPrice: e.target.value })} />
                </label>
                <label className="block">
                  <span className="label">Brand</span>
                  <input className="input" value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} />
                </label>
                <label className="block">
                  <span className="label">Category</span>
                  <input className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
                </label>
                <label className="block">
                  <span className="label">Availability</span>
                  <select className="input" value={form.availability} onChange={(e) => setForm({ ...form, availability: e.target.value })}>
                    <option value="unknown">Unknown</option>
                    <option value="in_stock">In stock</option>
                    <option value="out_of_stock">Out of stock</option>
                    <option value="preorder">Preorder</option>
                    <option value="discontinued">Discontinued</option>
                  </select>
                </label>
                <label className="block">
                  <span className="label">Source</span>
                  <select className="input" value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })}>
                    <option value="MANUAL">Manual</option>
                    <option value="DEMO">Demo fixture (simulated)</option>
                    <option value="JSON_ENDPOINT">Authorized JSON endpoint</option>
                  </select>
                </label>
                <label className="block sm:col-span-2">
                  <span className="label">Notes</span>
                  <input className="input" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} maxLength={500} />
                </label>
                <div className="sm:col-span-2">
                  <button className="btn btn-primary" type="submit" disabled={busy === "add"}>
                    {busy === "add" ? "Adding..." : "Add product"}
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>

        <section className="panel h-fit">
          <div className="border-b border-line px-5 py-4">
            <h2 className="font-display text-lg font-semibold">Alert rules</h2>
            <p className="text-sm text-muted">Rules run on every monitoring cycle for this product.</p>
          </div>

          <form onSubmit={createRule} className="space-y-3 px-5 py-5">
            <label className="block">
              <span className="label">Product</span>
              <select className="input" value={ruleDraft.productId} onChange={(e) => setRuleDraft({ ...ruleDraft, productId: e.target.value })}>
                <option value="">Select product</option>
                {rows.map((r) => (
                  <option key={r.productId} value={r.productId}>{r.product.title}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="label">Condition</span>
              <select className="input" value={ruleDraft.ruleType} onChange={(e) => setRuleDraft({ ...ruleDraft, ruleType: e.target.value })}>
                {RULE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </label>
            {(ruleDraft.ruleType === "price_below" ||
              ruleDraft.ruleType === "price_drop_pct" ||
              ruleDraft.ruleType === "availability") && (
              <label className="block">
                <span className="label">
                  {ruleDraft.ruleType === "price_below"
                    ? "Target price"
                    : ruleDraft.ruleType === "price_drop_pct"
                      ? "Drop percentage"
                      : "Availability value"}
                </span>
                {ruleDraft.ruleType === "availability" ? (
                  <select className="input" value={ruleDraft.threshold} onChange={(e) => setRuleDraft({ ...ruleDraft, threshold: e.target.value })}>
                    <option value="">Select status</option>
                    <option value="in_stock">In stock</option>
                    <option value="out_of_stock">Out of stock</option>
                    <option value="preorder">Preorder</option>
                  </select>
                ) : (
                  <input
                    className="input"
                    type="number"
                    min="0"
                    step="0.01"
                    value={ruleDraft.threshold}
                    onChange={(e) => setRuleDraft({ ...ruleDraft, threshold: e.target.value })}
                    required
                  />
                )}
              </label>
            )}
            <fieldset className="block">
              <legend className="label">Channels</legend>
              <div className="flex flex-wrap gap-3 text-sm">
                {[
                  { value: "in_app", label: "In-app" },
                  { value: "email", label: "Email" },
                  { value: "discord", label: "Discord" },
                ].map((c) => (
                  <label key={c.value} className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={ruleDraft.channels.split(",").includes(c.value)}
                      onChange={(e) => {
                        const current = ruleDraft.channels.split(",").filter(Boolean);
                        const next = e.target.checked
                          ? Array.from(new Set([...current, c.value]))
                          : current.filter((v) => v !== c.value);
                        setRuleDraft({ ...ruleDraft, channels: next.length ? next.join(",") : "in_app" });
                      }}
                    />
                    {c.label}
                  </label>
                ))}
              </div>
              <p className="mt-1 text-xs text-muted">Email and Discord require configured credentials; otherwise deliveries are recorded as skipped.</p>
            </fieldset>
            <button className="btn btn-primary w-full" type="submit" disabled={busy === "rule" || rows.length === 0}>
              {busy === "rule" ? "Creating..." : "Create rule"}
            </button>
          </form>

          <ul className="divide-y divide-line border-t border-line">
            {ruleRows.length === 0 ? (
              <li className="px-5 py-6 text-sm text-muted">No rules yet.</li>
            ) : (
              ruleRows.map((rule) => (
                <li key={rule.id} className="px-5 py-4 text-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium text-ink">
                        {RULE_OPTIONS.find((o) => o.value === rule.ruleType)?.label ?? rule.ruleType.replaceAll("_", " ")}
                      </p>
                      <p className="text-xs text-muted">{productById.get(rule.productId ?? "")?.title ?? "Product"}</p>
                      {rule.threshold && <p className="text-xs text-muted">Threshold: {rule.threshold}</p>}
                      <p className="text-xs text-muted">Channels: {rule.channels.replaceAll(",", ", ")}</p>
                    </div>
                    <span className={`badge ${rule.isActive ? "badge-success" : "badge-neutral"}`}>
                      {rule.isActive ? "Active" : "Off"}
                    </span>
                  </div>
                  <div className="mt-2 flex gap-2">
                    <button className="btn btn-ghost px-2 py-1 text-xs" disabled={busy === `rule-${rule.id}`} onClick={() => toggleRule(rule)}>
                      {rule.isActive ? "Disable" : "Enable"}
                    </button>
                    <button className="btn btn-ghost px-2 py-1 text-xs text-danger" disabled={busy === `rule-${rule.id}`} onClick={() => deleteRule(rule)}>
                      Delete
                    </button>
                  </div>
                </li>
              ))
            )}
          </ul>
        </section>
      </div>
    </div>
  );
}
