import { DashboardShell } from "@/components/dashboard-shell";
import { requirePageAdmin } from "@/lib/auth-server";
import { getDb } from "@/db/client";
import { jobRuns } from "@/db/schema";
import { desc } from "drizzle-orm";
import RunMonitoringButton from "./run-monitoring-button";

export const metadata = { title: "Admin Jobs" };

type JobResult = {
  productsChecked?: number;
  checkedSources?: number;
  observationsRecorded?: number;
  alertsFired?: number;
  message?: string;
  failureClasses?: Record<string, number>;
};

function parseResult(raw: string | null): JobResult {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as JobResult) : {};
  } catch {
    return {};
  }
}

function statusBadge(status: string) {
  const normalized = status.toLowerCase();
  if (normalized === "success" || normalized === "completed") return "badge-success";
  if (normalized === "failed") return "badge-danger";
  if (normalized === "running") return "badge-warn";
  return "badge-neutral";
}

export default async function AdminJobsPage() {
  const user = await requirePageAdmin();
  const db = getDb();
  const runs = await db.select().from(jobRuns).orderBy(desc(jobRuns.startedAt)).limit(50);

  return (
    <DashboardShell
      user={user}
      title="Job Runs"
      subtitle="Monitor background job execution, run monitoring cycles, and inspect failures."
    >
      <div className="space-y-6">
        <div className="panel p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-lg font-semibold">Manual monitoring trigger</h2>
              <p className="text-sm text-muted">
                Runs one cycle against all active monitored products with enabled sources. Demo sources produce
                deterministic observations; provider failures are classified and never recorded as stock changes.
              </p>
            </div>
            <RunMonitoringButton />
          </div>
        </div>

        <div className="panel">
          <div className="border-b border-line px-5 py-4">
            <p className="text-sm text-muted">{runs.length} recent run{runs.length === 1 ? "" : "s"}</p>
          </div>
          {runs.length === 0 ? (
            <div className="px-5 py-12 text-center text-sm text-muted">No job runs recorded yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-sm">
                <thead className="bg-canvas text-left text-xs uppercase tracking-wide text-muted">
                  <tr>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Started</th>
                    <th className="px-5 py-3">Duration</th>
                    <th className="px-5 py-3">Products</th>
                    <th className="px-5 py-3">Sources</th>
                    <th className="px-5 py-3">Observations</th>
                    <th className="px-5 py-3">Alerts</th>
                    <th className="px-5 py-3">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {runs.map((run) => {
                    const result = parseResult(run.resultJson);
                    const duration = run.startedAt && run.finishedAt
                      ? `${Math.max(0, new Date(run.finishedAt).getTime() - new Date(run.startedAt).getTime())}ms`
                      : "—";
                    return (
                      <tr key={run.id}>
                        <td className="px-5 py-3 capitalize">
                          <span className={`badge ${statusBadge(run.status)}`}>{run.status}</span>
                        </td>
                        <td className="whitespace-nowrap px-5 py-3 text-muted">
                          {run.startedAt ? new Date(run.startedAt).toLocaleString() : "—"}
                        </td>
                        <td className="px-5 py-3 text-muted">{duration}</td>
                        <td className="px-5 py-3">{result.productsChecked ?? "—"}</td>
                        <td className="px-5 py-3">{result.checkedSources ?? "—"}</td>
                        <td className="px-5 py-3">{result.observationsRecorded ?? "—"}</td>
                        <td className="px-5 py-3">{result.alertsFired ?? "—"}</td>
                        <td className="max-w-[320px] px-5 py-3 text-muted">
                          <span className="block truncate" title={run.error ?? result.message ?? ""}>
                            {run.error ?? result.message ?? "—"}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </DashboardShell>
  );
}
