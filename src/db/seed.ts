import { getDb } from "./client";
import { plans, planEntitlements, users, integrationConfigs } from "./schema";
import { createId } from "../lib/id";
import { hashPassword } from "../lib/password";
import { eq } from "drizzle-orm";

async function upsertPlan(code: string, name: string, monthlyPrice: number, sortOrder: number, description: string, entitlements: Record<string, string | number | boolean>) {
  const db = getDb();
  const existing = await db.select().from(plans).where(eq(plans.code, code)).limit(1);
  let planId = existing[0]?.id;
  if (!planId) {
    planId = createId("plan");
    await db.insert(plans).values({ id: planId, code, name, monthlyPrice, currency: "USD", active: true, sortOrder, description });
  } else {
    await db.update(plans).set({ name, monthlyPrice, sortOrder, description, updatedAt: new Date() }).where(eq(plans.id, planId));
  }
  // Replace entitlements for simplicity
  await db.delete(planEntitlements).where(eq(planEntitlements.planId, planId));
  for (const [key, value] of Object.entries(entitlements)) {
    await db.insert(planEntitlements).values({ id: createId("ent"), planId, key, value: JSON.stringify(value) });
  }
}

async function seedIntegrations() {
  const db = getDb();
  const defs = [
    { provider: "whop", displayName: "Whop", purpose: "Subscriptions, memberships, billing webhooks", status: "IMPLEMENTED", authMethod: "API key + webhook secret", requiredEnvVars: ["WHOP_API_KEY","WHOP_WEBHOOK_SECRET","WHOP_APP_ID","WHOP_CLIENT_ID","WHOP_CLIENT_SECRET","NEXT_PUBLIC_WHOP_CHECKOUT_URL"], registrationUrl: "https://whop.com/dashboard/developer/", approvalRequirements: "Create Whop app, configure webhook, provide credentials", manualActionRequired: "Create/configure Whop app and supply credentials in environment" },
    { provider: "discord", displayName: "Discord", purpose: "Bot notifications, OAuth account linking, channel delivery", status: "IMPLEMENTED", authMethod: "Bot token + OAuth2", requiredEnvVars: ["DISCORD_BOT_TOKEN","DISCORD_CLIENT_ID","DISCORD_CLIENT_SECRET","DISCORD_REDIRECT_URI"], registrationUrl: "https://discord.com/developers/applications", approvalRequirements: "Create Discord application/bot and authorize permissions", manualActionRequired: "Create Discord app/bot, configure OAuth redirect, supply credentials" },
    { provider: "email", displayName: "Email Provider", purpose: "Transactional emails (password reset, notifications)", status: "IMPLEMENTED", authMethod: "SMTP or API key", requiredEnvVars: ["EMAIL_PROVIDER","EMAIL_FROM","SMTP_HOST","SMTP_PORT","SMTP_USER","SMTP_PASS","RESEND_API_KEY"], registrationUrl: "https://resend.com/ or SMTP provider", approvalRequirements: "Provider account and verified sender/domain", manualActionRequired: "Configure email provider credentials and sender identity" },
    { provider: "cloudflare", displayName: "Cloudflare", purpose: "Hosting, Workers, D1/KV/R2/Queues deployment", status: "IMPLEMENTED", authMethod: "Account + API token", requiredEnvVars: ["CLOUDFLARE_ACCOUNT_ID","CLOUDFLARE_API_TOKEN"], registrationUrl: "https://dash.cloudflare.com/", approvalRequirements: "Cloudflare account and production resource configuration", manualActionRequired: "Authorize account, configure Pages/Workers/D1/resources, set secrets" },
    { provider: "amazon_associates", displayName: "Amazon Associates", purpose: "Affiliate commission on outbound Amazon clicks", status: "IMPLEMENTED", authMethod: "Associates tracking tag", requiredEnvVars: ["AFFILIATE_AMAZON_TAG"], registrationUrl: "https://affiliate-program.amazon.com/", approvalRequirements: "Approved Associates account and 3 qualifying sales in 180 days", manualActionRequired: "Join the program and set AFFILIATE_AMAZON_TAG after approval" },
    { provider: "ebay_partner_network", displayName: "eBay Partner Network", purpose: "Affiliate commission on outbound eBay clicks", status: "IMPLEMENTED", authMethod: "Campaign ID", requiredEnvVars: ["AFFILIATE_EBAY_CAMPAIGN_ID"], registrationUrl: "https://partnernetwork.ebay.com/", approvalRequirements: "Approved EPN publisher account", manualActionRequired: "Join EPN and set AFFILIATE_EBAY_CAMPAIGN_ID after approval" },
  ];
  for (const d of defs) {
    const existing = await db.select().from(integrationConfigs).where(eq(integrationConfigs.provider, d.provider)).limit(1);
    const values = {
      provider: d.provider,
      displayName: d.displayName,
      purpose: d.purpose,
      status: d.status,
      authMethod: d.authMethod,
      requiredEnvVarsJson: JSON.stringify(d.requiredEnvVars),
      registrationUrl: d.registrationUrl,
      approvalRequirements: d.approvalRequirements,
      manualActionRequired: d.manualActionRequired,
      updatedAt: new Date(),
    };
    if (!existing[0]) {
      await db.insert(integrationConfigs).values({ id: createId("int"), ...values, createdAt: new Date() });
    } else {
      await db.update(integrationConfigs).set(values).where(eq(integrationConfigs.provider, d.provider));
    }
  }
}

async function seedAdmin() {
  const db = getDb();
  const email = process.env.ADMIN_EMAIL || "admin@bubblebitx.local";
  const password = process.env.ADMIN_PASSWORD || "ChangeMe123!";
  const existing = await db.select().from(users).where(eq(users.email, email.toLowerCase())).limit(1);
  if (existing[0]) return;
  const passwordHash = await hashPassword(password);
  await db.insert(users).values({
    id: createId("usr"),
    email: email.toLowerCase(),
    passwordHash,
    name: "Administrator",
    role: "admin",
    status: "active",
  });
  console.log(`[seed] Admin created: ${email}`);
}

export async function seed() {
  await upsertPlan("free", "Free", 0, 0, "Limited discovery and tracking", {
    max_products_total: 25, max_watchlists: 3, max_active_alert_rules: 10, max_alerts_per_day: 50,
    refresh_interval_minutes: 60, historical_days: 7, discord_enabled: false, api_access: false, advanced_filters: false,
  });
  await upsertPlan("pro", "Pro", 19.99, 1, "Personal monitoring for serious deal hunters", {
    max_products_total: 250, max_watchlists: 10, max_active_alert_rules: 50, max_alerts_per_day: 500,
    refresh_interval_minutes: 15, historical_days: 180, discord_enabled: true, api_access: false, advanced_filters: true,
  });
  await upsertPlan("elite", "Elite", 39.99, 2, "Higher limits and advanced monitoring", {
    max_products_total: 5000, max_watchlists: 100, max_active_alert_rules: 500, max_alerts_per_day: 5000,
    refresh_interval_minutes: 5, historical_days: 730, discord_enabled: true, api_access: true, advanced_filters: true,
  });
  await seedIntegrations();
  await seedAdmin();
  console.log("[seed] Complete");
}

if (process.argv[1]?.includes("seed")) {
  seed().catch((e) => { console.error(e); process.exit(1); });
}