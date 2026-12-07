"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ShoppingBag, Repeat } from "lucide-react";
import { cn } from "@/lib/utils";

export type WorkspaceMode = "shopping" | "reseller";

/**
 * Switching workspace mode only changes priorities and navigation.
 * Watchlists, products, observations, and alerts are shared between modes.
 */
export function WorkspaceSwitcher({ mode }: { mode: WorkspaceMode }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState(false);

  async function switchTo(next: WorkspaceMode) {
    if (next === mode || busy) return;
    setBusy(true);
    try {
      await fetch("/api/user/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceMode: next }),
      });
      startTransition(() => router.refresh());
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="grid grid-cols-2 gap-1 rounded-xl border border-line bg-surface-alt/60 p-1"
      role="group"
      aria-label="Workspace mode"
    >
      <button
        type="button"
        onClick={() => switchTo("shopping")}
        aria-pressed={mode === "shopping"}
        className={cn(
          "inline-flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium transition",
          mode === "shopping" ? "bg-surface text-ink shadow-soft" : "text-ink-muted hover:text-ink",
        )}
        disabled={busy || pending}
      >
        <ShoppingBag size={13} /> Shopping
      </button>
      <button
        type="button"
        onClick={() => switchTo("reseller")}
        aria-pressed={mode === "reseller"}
        className={cn(
          "inline-flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium transition",
          mode === "reseller" ? "bg-surface text-ink shadow-soft" : "text-ink-muted hover:text-ink",
        )}
        disabled={busy || pending}
      >
        <Repeat size={13} /> Reseller
      </button>
    </div>
  );
}
