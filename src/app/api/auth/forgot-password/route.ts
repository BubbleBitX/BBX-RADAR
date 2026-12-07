import { NextRequest } from "next/server";
import { z } from "zod";
import { handleApiError, ok, parseJson, getRequestMeta } from "@/lib/api";
import { requestPasswordReset } from "@/lib/auth-service";
import { recordAudit } from "@/lib/auth-tokens";

const schema = z.object({ email: z.string().email() });

export async function POST(req: NextRequest) {
  try {
    const body = await parseJson(req, schema);
    const meta = getRequestMeta(req);
    const result = await requestPasswordReset(body.email);

    await recordAudit({
      action: "auth.password_reset_requested",
      entityType: "user",
      ipAddress: meta.ip,
      metadata: { email: body.email.toLowerCase(), delivered: result.delivered },
    });

    // The same shape every time: callers cannot tell whether the address exists.
    return ok({
      message: "If an account exists for that address, a reset link is on its way.",
      emailConfigured: result.delivered,
      ...(result.devResetUrl ? { devResetUrl: result.devResetUrl } : {}),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
