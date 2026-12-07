import { runMonitoringCycle as runEngineCycle } from "@/lib/monitoring/engine";

export async function runMonitoringCycle() {
  return runEngineCycle();
}

if (process.argv[1]?.includes("scheduler")) {
  runMonitoringCycle()
    .then((r) => { console.log("[scheduler]", r); process.exit(0); })
    .catch((e) => { console.error("[scheduler]", e); process.exit(1); });
}
