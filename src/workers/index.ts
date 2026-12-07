import { runMonitoringCycle } from "./scheduler";

runMonitoringCycle()
  .then((r) => console.log("[worker]", r))
  .catch((e) => { console.error("[worker]", e); process.exit(1); });
