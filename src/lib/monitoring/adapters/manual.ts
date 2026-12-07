import type { RetailerAdapter, AdapterCheckResult } from "../types";

export const manualAdapter: RetailerAdapter = {
  sourceType: "MANUAL",
  slug: "manual",
  label: "Manual / Demo Source",
  isConfigured: () => true,
  async checkProduct({ url }): Promise<AdapterCheckResult> {
    // Manual adapter is a no-op poller; observations are created via admin/API import.
    return { ok: true, observations: [], meta: { mode: "manual", url } };
  },
};
