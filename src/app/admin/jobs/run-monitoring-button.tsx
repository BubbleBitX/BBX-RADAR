"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function RunMonitoringButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function run() {
    setBusy(true); setMsg(null);
    try {
      const res = await fetch("/api/monitoring/run", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || "Run failed");
      setMsg(data.data?.result?.message || "Monitoring cycle completed");
      router.refresh();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Run failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center gap-3">
      <button className="btn btn-primary" onClick={run} disabled={busy}>{busy ? "Running..." : "Run monitoring cycle"}</button>
      {msg && <span className="text-xs text-muted">{msg}</span>}
    </div>
  );
}
