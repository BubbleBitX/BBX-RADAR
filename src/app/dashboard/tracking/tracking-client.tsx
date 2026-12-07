"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Pause, Play, Trash2 } from "lucide-react";

type Row = {
  id: string;
  watchlistId: string;
  watchlistName: string;
  productId: string;
  title: string;
  brand: string | null;
  currentPrice: number | null;
  currency: string;
  availabilityStatus: string;
  lastCheckedAt: string | null;
  lastChangeAt: string | null;
  desiredPrice: number | null;
  notes: string | null;
  priority: number;
  isPaused: boolean;
};

function money(value: number | null, currency = "USD") {
  if (value === null) return "—";
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(value);
  } catch {
    return `${value.toFixed(2)} ${currency}`;
  }
}

export default function TrackingClient({
  initial,
  watchlists,
}: {
  initial: Row[];
  watchlists: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [rows, setRows] = useState(initial);
  const [query, setQuery] = useState("");
  const [showPaused, setShowPaused] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (!showPaused && r.isPaused) return false;
      if (!q) return true;
      return r.title.toLowerCase().includes(q) || (r.brand ?? "").toLowerCase().includes(q) || r.watchlistName.toLowerCase().includes(q);
    });
  }, [rows, query, showPaused]);

  async function patch(row: Row, body: Record<string, unknown>) {
    setBusy(row.id);
    setError(null);
    try {
      const res = await fetch(`/api/watchlists/${row.watchlistId}/items/${row.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error?.message || "Update failed");
      if (body.watchlistId) {
        const nextList = watchlists.find((w) => w.id === body.watchlistId);
        setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, watchlistId: String(body.watchlistId), watchlistName: nextList?.name ?? r.watchlistName } : r)));
      } else {
        setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, ...(data?.data?.item ?? {}) } : r)));
      }
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Update failed");
    } finally {
      setBusy(null);
    }
  }

  async function remove(row: Row) {
    if (!confirm(`Stop tracking "${row.title}"?`)) return;
    setBusy(row.id);
    setError(null);
    try {
      const res = await fetch(`/api/watchlists/${row.watchlistId}/items/${row.id}`, { method: "DELETE" });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error?.message || "Delete failed");
      setRows((prev) => prev.filter((r) => r.id !== row.id));
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Delete failed");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-3">
      {error && <p className="rounded-lg border border-danger/20 bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <input
          className="input max-w-xs"
          placeholder="Search tracked products"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search tracked products"
        />
        <label className="inline-flex items-center gap-2 text-sm text-muted">
          <input type="checkbox" checked={showPaused} onChange={(e) => setShowPaused(e.target.checked)} />
          Show paused
        </label>
      </div>

      <div className="table-shell">
        <table className="table-base">
          <thead>
            <tr>
              <th>Product</th>
              <th>Watchlist</th>
              <th>Price</th>
              <th>Availability</th>
              <th>Last checked</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr key={row.id} className={row.isPaused ? "opacity-60" : ""}>
                <td>
                  <Link href={`/dashboard/products/${row.productId}`} className="font-medium text-ink hover:text-signal">
                    {row.title}
                  </Link>
                  <div className="text-xs text-muted">
                    {[row.brand, row.notes].filter(Boolean).join(" · ") || "—"}
                    {row.isPaused && <span className="ml-2 badge badge-warn">Paused</span>}
                  </div>
                </td>
                <td className="text-muted">{row.watchlistName}</td>
                <td>
                  <div className="font-medium">{money(row.currentPrice, row.currency)}</div>
                  {row.desiredPrice !== null && <div className="text-xs text-muted">Target {money(row.desiredPrice, row.currency)}</div>}
                </td>
                <td>
                  <span className={`badge ${row.availabilityStatus === "in_stock" ? "badge-success" : row.availabilityStatus === "out_of_stock" ? "badge-danger" : "badge-neutral"}`}>
                    {row.availabilityStatus.replaceAll("_", " ")}
                  </span>
                </td>
                <td className="text-xs text-muted">{row.lastCheckedAt ? new Date(row.lastCheckedAt).toLocaleString() : "Never"}</td>
                <td>
                  <div className="flex justify-end gap-1">
                    <button
                      className="btn btn-ghost px-2 py-1 text-xs"
                      disabled={busy === row.id}
                      onClick={() => patch(row, { isPaused: !row.isPaused })}
                    >
                      {row.isPaused ? <Play size={13} /> : <Pause size={13} />}
                      {row.isPaused ? "Resume" : "Pause"}
                    </button>
                    {watchlists.length > 1 && (
                      <select
                        className="rounded-lg border border-line bg-white px-2 py-1 text-xs"
                        value=""
                        disabled={busy === row.id}
                        onChange={(e) => {
                          if (e.target.value) patch(row, { watchlistId: e.target.value });
                        }}
                        aria-label={`Move ${row.title} to another watchlist`}
                      >
                        <option value="">Move…</option>
                        {watchlists.filter((w) => w.id !== row.watchlistId).map((w) => (
                          <option key={w.id} value={w.id}>{w.name}</option>
                        ))}
                      </select>
                    )}
                    <button
                      className="btn btn-ghost px-2 py-1 text-xs text-danger"
                      disabled={busy === row.id}
                      onClick={() => remove(row)}
                      aria-label={`Stop tracking ${row.title}`}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {visible.length === 0 && <p className="py-6 text-center text-sm text-muted">No products match this view.</p>}
    </div>
  );
}
