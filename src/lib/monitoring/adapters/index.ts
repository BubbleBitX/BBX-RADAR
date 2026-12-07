import { manualAdapter } from "./manual";
import type { RetailerAdapter } from "../types";

const adapters: RetailerAdapter[] = [manualAdapter];

export function getAdapterForSourceType(sourceType: string): RetailerAdapter {
  return adapters.find((a) => a.sourceType === sourceType) ?? manualAdapter;
}

export function listAdapters() {
  return adapters.map((a) => ({
    slug: a.slug,
    sourceType: a.sourceType,
    label: a.label,
    configured: a.isConfigured(),
  }));
}
