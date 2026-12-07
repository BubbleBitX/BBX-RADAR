"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck } from "lucide-react";

export type AlertRow = {
  id: string;
  type: string;
  severity: string;
  title: string;
  message: string;
  payloadJson: string | null;
  isRead: boolean;
  createdAt: string;
  productId: string | null;
  productTitle: string | null;
};

function parsePayload(raw: string | null): Record<string, unknown> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

const TYPE_LABELS: Record<string, string> = {
  PRICE_DROP: "Price drop",
  PRICE_BELOW_TARGET: "Target price",
  RESTOCK: "Back in stock",
  BACK_IN_STOCK: "Back in stock",
  AVAILABILITY_CHANGE: "Availability",
  price_drop: "Price drop",
  price_below: "Target price",
  restock: "Back in stock",
};

export default function AlertsClient({ initial, unreadCount }: { initial: AlertRow[]; unreadCount: number }) {
  const router = useRouter();
  const [items, setItems] = useState(initial);
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const visible = useMemo(
    () => (filter === "unread" ? items.filter((a) => !a.isRead) : items),
    [items, filter],
  );
  const unread = items.filter((a) => !a.isRead).length || unreadCount;

  async function markRead(id: string) {
    setBusy(id);
    setError(null);
    try {
      const res = await fetch(`/api/alerts/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isRead: true }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error?.message || "Could not update alert");
      setItems((prev) => prev.map((a) => (a.id === id ? { ...a, isRead: true } : a)));
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update alert");
    } finally {
      setBusy(null);
    }
  }

  async function readAll() {
    setBusy("all");
    setError(null);
    try {
      const res = await fetch("/api/alerts/read-all", { method: "POST" });
      if (!res.ok) throw new Error("Could not mark all alerts read");
      setItems((prev) => prev.map((a) => ({ ...a, isRead: true })));
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not mark alerts read");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-full border border-line bg-surface p-1" role="tablist" aria-label="Alert filter">
          {(["all", "unread"] as const).map((value) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={filter === value}
              onClick={() => setFilter(value)}
              className={`rounded-full px-3 py-1.5 text-xs font-medium capitalize transition ${
                filter === value ? "bg-ink text-white" : "text-ink-muted hover:text-ink"
              }`}
            >
              {value} {value === "unread" && unread > 0 ? `(${unread})` : ""}
            </button>
          ))}
        </div>
        <button className="btn btn-secondary px-3 py-1.5 text-xs" onClick={readAll} disabled={busy === "all" || unread === 0}>
          <CheckCheck size={14} /> Mark all read
        </button>
      </div>

      {error && <p className="rounded-lg border border-danger/20 bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}

      <div className="panel">
        {visible.length === 0 ? (
          <div className="px-5 py-14 text-center">
            <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-surface-alt text-ink-muted">
              <Bell size={20} />
            </div>
            <p className="mt-4 text-sm font-medium text-ink">No alerts to show</p>
            <p className="mt-1 text-sm text-muted">
              Alerts appear after a monitoring run detects a change that matches one of your rules.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {visible.map((a) => {
              const payload = parsePayload(a.payloadJson);
              const isDemo = payload.demoData === true;
              return (
                <li key={a.id} className={`px-5 py-4 ${!a.isRead ? "bg-signal-soft/30" : ""}`}>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`badge ${a.isRead ? "badge-neutral" : "badge-signal"}`}>
                          {a.isRead ? "Read" : "New"}
                        </span>
                        <span className="badge badge-neutral">{TYPE_LABELS[a.type] ?? a.type.replaceAll("_", " ")}</span>
                        {isDemo && <span className="badge badge-warn">Demo data</span>}
                        <span className="text-sm font-medium text-ink">{a.title}</span>
                      </div>
                      <p className="mt-1 text-sm text-muted">{a.message}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted">
                        <span>{new Date(a.createdAt).toLocaleString()}</span>
                        {a.productId && (
                          <Link href={`/dashboard/products/${a.productId}`} className="font-medium text-signal hover:underline">
                            {a.productTitle ?? "View product"}
                          </Link>
                        )}
                      </div>
                    </div>
                    {!a.isRead && (
                      <button
                        className="btn btn-ghost shrink-0 px-2 py-1 text-xs"
                        disabled={busy === a.id}
                        onClick={() => markRead(a.id)}
                      >
                        Mark read
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
