export const USER_ROLES = ["customer", "admin", "support"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const SUBSCRIPTION_STATUSES = [
  "inactive", "trialing", "active", "past_due", "canceled", "expired", "refunded", "chargeback",
] as const;
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

export const INTEGRATION_STATUSES = [
  "NOT_IMPLEMENTED", "IMPLEMENTED", "AWAITING_CREDENTIALS", "AWAITING_AUTHORIZATION",
  "AWAITING_PROVIDER_APPROVAL", "CONFIGURED", "CONNECTED", "DEGRADED", "FAILED", "DISABLED",
] as const;
export type IntegrationStatus = (typeof INTEGRATION_STATUSES)[number];

export const ALERT_TYPES = ["PRICE_DROP", "RESTOCK", "NEW_RELEASE", "AVAILABILITY", "PRICE_INCREASE"] as const;
export type AlertType = (typeof ALERT_TYPES)[number];

export const NOTIFICATION_CHANNELS = ["DISCORD", "DASHBOARD", "EMAIL"] as const;
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];

export const NOTIFICATION_STATUSES = ["PENDING", "SENT", "FAILED", "SKIPPED", "RETRYING"] as const;
export type NotificationStatus = (typeof NOTIFICATION_STATUSES)[number];

export const JOB_STATUSES = ["PENDING", "RUNNING", "SUCCEEDED", "FAILED", "DEAD_LETTER"] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

export const RETAILER_SOURCE_TYPES = ["OFFICIAL_API", "AFFILIATE_FEED", "APPROVED_INTEGRATION", "PERMITTED_ENDPOINT", "MANUAL"] as const;
export type RetailerSourceType = (typeof RETAILER_SOURCE_TYPES)[number];
