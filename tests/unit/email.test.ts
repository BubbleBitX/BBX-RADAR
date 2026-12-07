import { afterEach, describe, expect, it, vi } from "vitest";
import { activeEmailProvider, emailStatus } from "../../src/lib/email";
import { buildAlertEmail } from "../../src/lib/email-templates";

function setEnv(overrides: Record<string, string>) {
  for (const [k, v] of Object.entries(overrides)) process.env[k] = v;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
  setEnv({ RESEND_API_KEY: "", SMTP_HOST: "", SMTP_USER: "", SMTP_PASS: "", EMAIL_PROVIDER: "", EMAIL_FROM: "" });
});

/** env.ts caches; reload it so each test sees its own credentials. */
async function reload() {
  vi.resetModules();
  return { email: await import("../../src/lib/email"), templates: await import("../../src/lib/email-templates") };
}

describe("email configuration", () => {
  it("reports not configured when no provider credentials exist", () => {
    setEnv({ RESEND_API_KEY: "", SMTP_HOST: "", SMTP_USER: "", SMTP_PASS: "" });
    const status = emailStatus();
    expect(status.configured).toBe(false);
    expect(status.provider).toBeNull();
    expect(activeEmailProvider()).toBeNull();
  });

  it("prefers Resend, falls back to SMTP, and honours EMAIL_PROVIDER", async () => {
    setEnv({ RESEND_API_KEY: "re_test", SMTP_HOST: "", SMTP_USER: "", SMTP_PASS: "" });
    const { email } = await reload();
    expect(email.activeEmailProvider()?.id).toBe("resend");

    // Explicit SMTP preference wins when SMTP credentials exist.
    setEnv({ RESEND_API_KEY: "", SMTP_HOST: "smtp.example.com", SMTP_USER: "u", SMTP_PASS: "p", EMAIL_PROVIDER: "smtp" });
    const { email: smtpEmail } = await reload();
    expect(smtpEmail.activeEmailProvider()?.id).toBe("smtp");

    // An explicit preference that is not configured means no provider at all.
    setEnv({ RESEND_API_KEY: "", SMTP_HOST: "", SMTP_USER: "", SMTP_PASS: "", EMAIL_PROVIDER: "resend" });
    const { email: noneEmail } = await reload();
    expect(noneEmail.activeEmailProvider()).toBeNull();
  });

  it("skips rather than pretending to send when unconfigured", async () => {
    setEnv({ RESEND_API_KEY: "", SMTP_HOST: "", SMTP_USER: "", SMTP_PASS: "" });
    const { email } = await reload();
    const result = await email.sendEmail({ to: "a@b.co", subject: "s", html: "<p>x</p>", text: "x" });
    expect(result.status).toBe("skipped");
  });
});

describe("resend delivery", () => {
  it("marks a delivery as sent only after the provider accepts it", async () => {
    setEnv({ RESEND_API_KEY: "re_test", EMAIL_FROM: "RADAR <alerts@example.com>" });
    const fetchMock = vi.fn(async () =>
      Response.json({ id: "msg_123" }, { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const { email } = await reload();

    const result = await email.sendEmail({ to: "buyer@example.com", subject: "Price alert", html: "<p>hi</p>", text: "hi" });
    expect(result).toEqual({ status: "sent", providerMessageId: "msg_123", provider: "resend" });

    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    const body = JSON.parse(String(init.body)) as Record<string, unknown>;
    expect(body.from).toBe("RADAR <alerts@example.com>");
    expect(body.to).toEqual(["buyer@example.com"]);
  });

  it("surfaces a provider error instead of claiming success", async () => {
    setEnv({ RESEND_API_KEY: "re_test" });
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ message: "domain is not verified" }, { status: 403 })));
    const { email } = await reload();

    const result = await email.sendEmail({ to: "buyer@example.com", subject: "s", html: "<p>x</p>", text: "x" });
    expect(result.status).toBe("failed");
    if (result.status === "failed") expect(result.error).toContain("domain is not verified");
  });

  it("treats a network failure as failed, never as sent", async () => {
    setEnv({ RESEND_API_KEY: "re_test" });
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("socket hang up"); }));
    const { email } = await reload();

    const result = await email.sendEmail({ to: "buyer@example.com", subject: "s", html: "<p>x</p>", text: "x" });
    expect(result.status).toBe("failed");
  });
});

describe("alert email template", () => {
  it("escapes untrusted product text and includes the read link", () => {
    const built = buildAlertEmail({
      recipientName: "Buyer",
      productTitle: '<script>alert("x")</script>',
      alertTitle: "Widget hit your target price",
      alertMessage: "Price 80 is at or below target 90",
      markReadUrl: "https://app.test/api/alerts/alr_1/read-by-token?token=abc",
      dashboardUrl: "https://app.test/dashboard/alerts",
    });
    expect(built.subject).toBe("Widget hit your target price");
    expect(built.html).not.toContain("<script>");
    expect(built.html).toContain("&lt;script&gt;");
    expect(built.html).toContain("read-by-token?token=abc");
    expect(built.text).toContain("Mark this alert as read");
    expect(built.headers["List-Unsubscribe"]).toContain("/dashboard/watchlists");
  });
});
