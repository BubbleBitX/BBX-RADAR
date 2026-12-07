import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";
import { users } from "./users";

export const integrationConfigs = sqliteTable("integration_configs", {
  id: text("id").primaryKey(),
  provider: text("provider").notNull().unique(), // whop, discord, email, cloudflare, etc.
  displayName: text("display_name").notNull(),
  purpose: text("purpose").notNull(),
  status: text("status").notNull().default("NOT_IMPLEMENTED"),
  authMethod: text("auth_method"),
  requiredEnvVarsJson: text("required_env_vars_json").default("[]"),
  requiredPermissionsJson: text("required_permissions_json").default("[]"),
  registrationUrl: text("registration_url"),
  approvalRequirements: text("approval_requirements"),
  webhookConfigJson: text("webhook_config_json"),
  configStatus: text("config_status").default("not_configured"),
  healthStatus: text("health_status").default("unknown"),
  lastSuccessAt: integer("last_success_at", { mode: "timestamp_ms" }),
  lastError: text("last_error"),
  manualActionRequired: text("manual_action_required"),
  productionActivationStatus: text("production_activation_status").default("pending"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
});

export const discordAccounts = sqliteTable("discord_accounts", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  discordUserId: text("discord_user_id").notNull(),
  username: text("username"),
  accessTokenEncrypted: text("access_token_encrypted"),
  refreshTokenEncrypted: text("refresh_token_encrypted"),
  scopes: text("scopes"),
  guildId: text("guild_id"),
  channelId: text("channel_id"),
  connectedAt: integer("connected_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
  disconnectedAt: integer("disconnected_at", { mode: "timestamp_ms" }),
});

export const jobRuns = sqliteTable("job_runs", {
  id: text("id").primaryKey(),
  jobType: text("job_type").notNull(),
  status: text("status").notNull().default("PENDING"),
  payloadJson: text("payload_json"),
  attemptCount: integer("attempt_count").notNull().default(0),
  maxAttempts: integer("max_attempts").notNull().default(3),
  scheduledAt: integer("scheduled_at", { mode: "timestamp_ms" }),
  startedAt: integer("started_at", { mode: "timestamp_ms" }),
  finishedAt: integer("finished_at", { mode: "timestamp_ms" }),
  error: text("error"),
  resultJson: text("result_json"),
  idempotencyKey: text("idempotency_key"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
});

export const systemSettings = sqliteTable("system_settings", {
  key: text("key").primaryKey(),
  valueJson: text("value_json").notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
});
