"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { RefreshCw } from "lucide-react";

export function RunMonitoringButton({ label = "Run monitoring" }: { label?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/monitoring/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error?.message || "Monitoring run failed");
      setMessage(data?.data?.result?.message ?? "Monitoring run finished");
      router.refresh();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Monitoring run failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={run}
        disabled={busy}
        className="btn btn-secondary px-3 py-2 text-sm"
      >
        <RefreshCw size={15} className={busy ? "animate-spin" : ""} />
        {busy ? "Running..." : label}
      </button>
      {message && <span className="max-w-xs text-right text-xs text-ink-muted">{message}</span>}
    </div>
  );
}
