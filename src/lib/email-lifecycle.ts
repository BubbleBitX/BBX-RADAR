import { getEnv } from "@/lib/env";

/** Transactional account emails. Same shape as an alert email. */
export type LifecycleEmail = { subject: string; html: string; text: string; headers: Record<string, string> };

function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function brand(): string {
  return getEnv().NEXT_PUBLIC_APP_NAME;
}

type LayoutInput = {
  heading: string;
  paragraphs: string[];
  cta?: { label: string; url: string };
  footer: string;
};

function layout(input: LayoutInput): string {
  const cta = input.cta
    ? `<p style="margin:0 0 24px;"><a href="${esc(input.cta.url)}" style="display:inline-block;background:#111827;color:#fff;text-decoration:none;font-size:14px;font-weight:600;padding:10px 18px;border-radius:8px;">${esc(input.cta.label)}</a></p>`
    : "";
  return [
    "<!doctype html>",
    '<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">',
    `<title>${esc(input.heading)}</title></head>`,
    '<body style="margin:0;padding:24px;background:#f6f7f9;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#111827;">',
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">',
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;">',
    `<tr><td style="padding:20px 24px;border-bottom:1px solid #e5e7eb;font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:#6b7280;">${esc(brand())}</td></tr>`,
    '<tr><td style="padding:24px;">',
    `<h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;">${esc(input.heading)}</h1>`,
    ...input.paragraphs.map(
      (p) => `<p style="margin:0 0 16px;font-size:15px;line-height:1.5;color:#374151;">${p}</p>`,
    ),
    cta,
    "</td></tr>",
    `<tr><td style="padding:16px 24px;border-top:1px solid #e5e7eb;font-size:12px;color:#9ca3af;line-height:1.5;">${input.footer}</td></tr>`,
    "</table></td></tr></table></body></html>",
  ].join("");
}

export function buildPasswordResetEmail(input: {
  recipientName: string;
  resetUrl: string;
  ttlMinutes: number;
}): LifecycleEmail {
  const heading = "Reset your password";
  return {
    subject: `Reset your ${brand()} password`,
    html: layout({
      heading,
      paragraphs: [
        `Hi ${esc(input.recipientName)},`,
        "We received a request to reset the password for your account. This link expires in " +
          `${input.ttlMinutes} minutes and works once.`,
        "If you did not request this, you can ignore this email - your password stays unchanged.",
      ],
      cta: { label: "Choose a new password", url: input.resetUrl },
      footer: `If the button does not work, paste this link into your browser: ${esc(input.resetUrl)}`,
    }),
    text: [
      heading,
      "",
      `Hi ${input.recipientName},`,
      "",
      `We received a request to reset the password for your ${brand()} account.`,
      `This link expires in ${input.ttlMinutes} minutes and works once:`,
      input.resetUrl,
      "",
      "If you did not request this, you can ignore this email - your password stays unchanged.",
    ].join("\n"),
    headers: { "X-Entity-Ref-ID": "password-reset" },
  };
}

export function buildEmailVerificationEmail(input: {
  recipientName: string;
  verifyUrl: string;
  ttlHours: number;
}): LifecycleEmail {
  const heading = "Confirm your email";
  return {
    subject: `Confirm your ${brand()} email`,
    html: layout({
      heading,
      paragraphs: [
        `Welcome, ${esc(input.recipientName)}.`,
        "Confirm this address so alert emails and account recovery reach you. " +
          `The link expires in ${input.ttlHours} hours.`,
      ],
      cta: { label: "Confirm my email", url: input.verifyUrl },
      footer: `If you did not create a ${esc(brand())} account, you can ignore this email.`,
    }),
    text: [
      heading,
      "",
      `Welcome, ${input.recipientName}.`,
      "",
      "Confirm this address so alert emails and account recovery reach you.",
      `The link expires in ${input.ttlHours} hours:`,
      input.verifyUrl,
      "",
      `If you did not create a ${brand()} account, you can ignore this email.`,
    ].join("\n"),
    headers: { "X-Entity-Ref-ID": "email-verification" },
  };
}

export function buildPasswordChangedEmail(input: { recipientName: string; when: Date }): LifecycleEmail {
  const heading = "Your password was changed";
  const when = input.when.toISOString().replace("T", " ").slice(0, 16) + " UTC";
  return {
    subject: `Your ${brand()} password was changed`,
    html: layout({
      heading,
      paragraphs: [
        `Hi ${esc(input.recipientName)},`,
        `The password for your account was changed at ${esc(when)}. All other sessions were signed out.`,
        "If this was not you, reset your password immediately and contact support.",
      ],
      cta: { label: "Open my account", url: `${getEnv().NEXT_PUBLIC_APP_URL}/account` },
      footer: `Sent by ${esc(brand())}.`,
    }),
    text: [
      heading,
      "",
      `Hi ${input.recipientName},`,
      "",
      `Your password was changed at ${when}. All other sessions were signed out.`,
      "If this was not you, reset your password immediately and contact support.",
    ].join("\n"),
    headers: { "X-Entity-Ref-ID": "password-changed" },
  };
}
