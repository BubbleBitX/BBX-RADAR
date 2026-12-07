import { NextRequest } from "next/server";
import { z } from "zod";
import { fail, handleApiError, ok, parseJson } from "@/lib/api";
import { resetPassword } from "@/lib/auth-service";
import { recordAudit } from "@/lib/auth-tokens";

const schema = z.object({
  token: z.string().min(16),
  password: z.string().min(8).max(128),
});

export async function POST(req: NextRequest) {
  try {
    const body = await parseJson(req, schema);
    const result = await resetPassword(body);
    if (!result.ok) {
      const messages: Record<typeof result.code, string> = {
        invalid_token: "This reset link is invalid or has expired. Request a new one.",
        weak_password: "Password must be at least 8 characters.",
        same_password: "Choose a password different from your current one.",
        inactive: "This account cannot be reset. Contact support.",
      };
      return fail(messages[result.code], result.code === "invalid_token" ? 400 : 422);
    }

    await recordAudit({
      actorUserId: result.userId,
      action: "auth.password_reset_completed",
      entityType: "user",
      entityId: result.userId,
    });

    return ok({
      message: "Password updated. Sign in with your new password.",
      // The session was revoked on purpose: a stolen link cannot keep you logged in.
      sessionsRevoked: true,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
