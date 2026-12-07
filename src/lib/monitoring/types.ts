import type { RetailerSourceType } from "@/db/schema";

export type NormalizedObservation = {
  sourceProductId?: string | null;
  sourceUrl: string;
  title?: string | null;
  brand?: string | null;
  imageUrl?: string | null;
  price: number;
  currency: string;
  availabilityStatus: "in_stock" | "out_of_stock" | "preorder" | "unknown" | "discontinued";
  raw?: unknown;
  observedAt?: Date;
};

export type AdapterCheckResult = {
  ok: boolean;
  observations: NormalizedObservation[];
  error?: string;
  meta?: Record<string, unknown>;
};

export interface RetailerAdapter {
  sourceType: RetailerSourceType;
  slug: string;
  label: string;
  isConfigured(): boolean;
  checkProduct(input: { url: string; productId: string; externalId?: string | null }): Promise<AdapterCheckResult>;
}

export type AlertEvaluationContext = {
  productId: string;
  previous: { price: number | null; availabilityStatus: string | null } | null;
  current: { price: number; availabilityStatus: string };
};
