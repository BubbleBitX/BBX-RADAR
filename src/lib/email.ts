import { getEnv } from "@/lib/env";

/**
 * Outbound email. Resend (HTTP API) or SMTP - whichever is configured.
 *
 * Every send returns a result instead of throwing: callers record the outcome so
 * a delivery row never claims "sent" when nothing left the building.
 */
export type EmailMessage = {
  to: string;
  subject: string;
  html: string;
  text: string;
  /** Optional RFC 5322 headers, e.g. List-Unsubscribe. */
  headers?: Record<string, string>;
};

export type EmailResult =
  | { status: "sent"; providerMessageId: string | null; provider: string }
  | { status: "skipped"; error: string }
  | { status: "failed"; error: string; provider: string | null };

export type EmailProvider = {
  id: "resend" | "smtp";
  isConfigured(): boolean;
  send(message: EmailMessage, timeoutMs: number): Promise<EmailResult>;
};

const DEFAULT_FROM = "BUBBLEBITX RADAR <onboarding@resend.dev>";

export function senderAddress(): string {
  const env = getEnv();
  return env.EMAIL_FROM.trim() || DEFAULT_FROM;
}

const resendProvider: EmailProvider = {
  id: "resend",
  isConfigured() {
    return Boolean(getEnv().RESEND_API_KEY);
  },
  async send(message, timeoutMs) {
    const env = getEnv();
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          authorization: `Bearer ${env.RESEND_API_KEY}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          from: senderAddress(),
          to: [message.to],
          subject: message.subject,
          html: message.html,
          text: message.text,
          headers: message.headers,
        }),
        signal: AbortSignal.timeout(timeoutMs),
      });

      const payload = (await res.json().catch(() => null)) as { id?: string; message?: string } | null;
      if (!res.ok) {
        // Provider errors sometimes echo fragments of the API key; never store them.
        const detail = redactSecrets(payload?.message ?? `HTTP ${res.status}`);
        return { status: "failed", error: `resend: ${detail}`.slice(0, 500), provider: "resend" };
      }
      return { status: "sent", providerMessageId: payload?.id ?? null, provider: "resend" };
    } catch (err) {
      return { status: "failed", error: `resend: ${describe(err)}`.slice(0, 500), provider: "resend" };
    }
  },
};

const smtpProvider: EmailProvider = {
  id: "smtp",
  isConfigured() {
    const env = getEnv();
    return Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);
  },
  async send(message, timeoutMs) {
    const env = getEnv();
    if (!smtpProvider.isConfigured()) {
      return { status: "skipped", error: "SMTP is not configured" };
    }
    try {
      // Imported lazily so the dependency is only loaded when SMTP is used.
      const nodemailer = await import("nodemailer");
      const transport = nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: Number(env.SMTP_PORT) || 587,
        secure: Number(env.SMTP_PORT) === 465,
        auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
        connectionTimeout: timeoutMs,
        greetingTimeout: timeoutMs,
        socketTimeout: timeoutMs,
      });
      const info = await transport.sendMail({
        from: senderAddress(),
        to: message.to,
        subject: message.subject,
        text: message.text,
        html: message.html,
        headers: message.headers,
      });
      return { status: "sent", providerMessageId: info.messageId ?? null, provider: "smtp" };
    } catch (err) {
      return { status: "failed", error: `smtp: ${describe(err)}`.slice(0, 500), provider: "smtp" };
    }
  },
};

/** Deterministic pick: an explicit EMAIL_PROVIDER wins, then Resend, then SMTP. */
export function activeEmailProvider(): EmailProvider | null {
  const env = getEnv();
  const preferred = env.EMAIL_PROVIDER.trim().toLowerCase();
  if (preferred === "resend") return resendProvider.isConfigured() ? resendProvider : null;
  if (preferred === "smtp") return smtpProvider.isConfigured() ? smtpProvider : null;
  if (resendProvider.isConfigured()) return resendProvider;
  if (smtpProvider.isConfigured()) return smtpProvider;
  return null;
}

export function emailStatus(): { configured: boolean; provider: string | null; from: string } {
  const provider = activeEmailProvider();
  return { configured: Boolean(provider), provider: provider?.id ?? null, from: senderAddress() };
}

/** Sends one message, never throwing. */
export async function sendEmail(message: EmailMessage, opts: { timeoutMs?: number } = {}): Promise<EmailResult> {
  const provider = activeEmailProvider();
  if (!provider) {
    return { status: "skipped", error: "No email provider is configured" };
  }
  return provider.send(message, opts.timeoutMs ?? 10_000);
}

function describe(err: unknown): string {
  return redactSecrets(err instanceof Error ? err.message : String(err));
}

/** Strips anything that looks like a credential from provider error text. */
export function redactSecrets(text: string): string {
  const env = getEnv();
  let out = text;
  for (const secret of [env.RESEND_API_KEY, env.SMTP_PASS]) {
    if (secret && secret.length >= 6) out = out.split(secret).join("[redacted]");
  }
  return out.replace(/(?:re|sk|key)_[A-Za-z0-9_-]{6,}/g, "[redacted]");
}
