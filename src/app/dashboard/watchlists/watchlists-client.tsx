"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type WL = { id: string; name: string; description: string | null; isDefault: boolean; createdAt: string | Date; updatedAt: string | Date };

export default function WatchlistsClient({ initial }: { initial: WL[] }) {
  const router = useRouter();
  const [items, setItems] = useState<WL[]>(initial);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy("create"); setMsg(null);
    try {
      const res = await fetch("/api/watchlists", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: name.trim(), description: description.trim() || undefined }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || "Failed to create");
      setItems((prev) => [data.data.watchlist, ...prev]);
      setName(""); setDescription("");
      router.refresh();
    } catch (e) { setMsg(e instanceof Error ? e.message : "Failed to create"); } finally { setBusy(null); }
  }

  async function remove(id: string) {
    if (!confirm("Delete this watchlist and its items?")) return;
    setBusy(id); setMsg(null);
    try {
      const res = await fetch(`/api/watchlists/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || "Failed to delete");
      setItems((prev) => prev.filter((w) => w.id !== id));
      router.refresh();
    } catch (e) { setMsg(e instanceof Error ? e.message : "Failed to delete"); } finally { setBusy(null); }
  }

  return (
    <div className="space-y-6">
      <div className="panel">
        <div className="border-b border-line px-5 py-4">
          <h2 className="font-display text-lg font-semibold">Create watchlist</h2>
          <p className="text-sm text-muted">Organize tracked products by intent, category, or sourcing goal.</p>
        </div>
        <form onSubmit={create} className="grid gap-4 px-5 py-5 sm:grid-cols-2">
          <label className="block">
            <span className="text-sm text-ink">Name *</span>
            <input className="input mt-1" value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} placeholder="e.g. Restock targets" />
          </label>
          <label className="block">
            <span className="text-sm text-ink">Description</span>
            <input className="input mt-1" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} placeholder="Optional" />
          </label>
          <div className="sm:col-span-2 flex items-center gap-3">
            <button className="btn btn-primary" type="submit" disabled={busy === "create"}>{busy === "create" ? "Creating..." : "Create watchlist"}</button>
            {msg && <span className="text-sm text-danger">{msg}</span>}
          </div>
        </form>
      </div>

      <div className="panel">
        <div className="border-b border-line px-5 py-4">
          <h2 className="font-display text-lg font-semibold">Your watchlists</h2>
          <p className="text-sm text-muted">{items.length} watchlist{items.length === 1 ? "" : "s"}</p>
        </div>
        {items.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <p className="text-sm text-muted">No watchlists yet. Create one to start tracking products.</p>
          </div>
        ) : (
          <div className="divide-y divide-line">
            {items.map((w) => (
              <div key={w.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Link href={`/dashboard/watchlists/${w.id}`} className="font-medium text-ink hover:text-signal">{w.name}</Link>
                    {w.isDefault && <span className="badge badge-info">Default</span>}
                  </div>
                  {w.description && <p className="text-sm text-muted truncate">{w.description}</p>}
                  <p className="mt-1 text-xs text-muted">Created {new Date(w.createdAt).toLocaleDateString()}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Link href={`/dashboard/watchlists/${w.id}`} className="btn btn-secondary px-3 py-1.5 text-xs">Open</Link>
                  <button className="btn btn-ghost px-3 py-1.5 text-xs text-danger" disabled={busy === w.id} onClick={() => remove(w.id)}>Delete</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
