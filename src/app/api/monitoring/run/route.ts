import { NextRequest } from "next/server";
import { ok, handleApiError } from "@/lib/api";
import { requireUser } from "@/lib/guards";
import { runMonitoringCycle } from "@/lib/monitoring/engine";
import { getEnv } from "@/lib/env";

/**
 * Executes one monitoring cycle. Customers only ever trigger their own scope;
 * admins may run the full cycle. The worker uses the same engine entry point.
 */
export async function POST(_req: NextRequest) {
  try {
    const auth = await requireUser();
    if ("error" in auth) return auth.error;

    if (getEnv().MONITORING_ENABLED !== "true") {
      return ok({ result: { ok: false, message: "Monitoring is disabled by configuration." } });
    }

    const isAdmin = auth.session.user.role === "admin";
    const result = await runMonitoringCycle(isAdmin ? {} : { userId: auth.session.user.id });
    return ok({ result });
  } catch (err) {
    return handleApiError(err);
  }
}
