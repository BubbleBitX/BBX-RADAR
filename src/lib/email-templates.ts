import { getEnv } from "@/lib/env";

export type AlertEmailInput = {
  recipientName: string;
  productTitle: string;
  alertTitle: string;
  alertMessage: string;
  /** Read link that marks the alert as read straight from the inbox. */
  markReadUrl: string;
  dashboardUrl: string;
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function appUrl(): string {
  const env = getEnv();
  return (env.NEXT_PUBLIC_APP_URL || env.APP_URL).replace(/\/+$/, "");
}

export function buildAlertEmail(input: AlertEmailInput): {
  subject: string;
  html: string;
  text: string;
  headers: Record<string, string>;
} {
  const brand = getEnv().NEXT_PUBLIC_APP_NAME;
  const product = escapeHtml(input.productTitle);
  const title = escapeHtml(input.alertTitle);
  const message = escapeHtml(input.alertMessage);
  const name = escapeHtml(input.recipientName);
  const markRead = escapeHtml(input.markReadUrl);
  const dashboard = escapeHtml(input.dashboardUrl);

  const text = [
    input.alertTitle,
    "",
    input.alertMessage,
    "",
    "Product: " + input.productTitle,
    "",
    "Mark this alert as read: " + input.markReadUrl,
    "Open your dashboard: " + input.dashboardUrl,
    "",
    "You receive this because you set an alert rule in " + brand + ".",
    "Manage or pause alerts: " + appUrl() + "/dashboard/watchlists",
  ].join("\n");

  const html = [
    "<!doctype html>",
    '<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">',
    "<title>" + title + "</title></head>",
    '<body style="margin:0;padding:24px;background:#f6f7f9;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#111827;">',
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">',
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;">',
    '<tr><td style="padding:20px 24px;border-bottom:1px solid #e5e7eb;font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:#6b7280;">' + escapeHtml(brand) + "</td></tr>",
    '<tr><td style="padding:24px;">',
    '<p style="margin:0 0 8px;font-size:13px;color:#6b7280;">Hi ' + name + ",</p>",
    '<h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;">' + title + "</h1>",
    '<p style="margin:0 0 24px;font-size:15px;line-height:1.5;color:#374151;">' + message + "</p>",
    '<p style="margin:0 0 24px;font-size:14px;color:#6b7280;">Product: <strong style="color:#111827;">' + product + "</strong></p>",
    '<p style="margin:0 0 8px;"><a href="' + markRead + '" style="display:inline-block;background:#111827;color:#fff;text-decoration:none;font-size:14px;font-weight:600;padding:10px 18px;border-radius:8px;">Mark as read</a></p>',
    '<p style="margin:16px 0 0;font-size:13px;color:#6b7280;"><a href="' + dashboard + '" style="color:#4f46e5;text-decoration:none;">Open your dashboard</a></p>',
    "</td></tr>",
    '<tr><td style="padding:16px 24px;border-top:1px solid #e5e7eb;font-size:12px;color:#9ca3af;line-height:1.5;">You receive this because you set an alert rule in ' + escapeHtml(brand) + ".",
    '<br><a href="' + escapeHtml(appUrl()) + '/dashboard/watchlists" style="color:#9ca3af;">Manage or pause alerts</a></td></tr>',
    "</table></td></tr></table></body></html>",
  ].join("\n");

  return {
    subject: input.alertTitle,
    html,
    text,
    headers: { "List-Unsubscribe": appUrl() + "/dashboard/watchlists" },
  };
}
