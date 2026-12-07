import { NextRequest } from "next/server";
import { z } from "zod";
import { fail, handleApiError, ok, parseJson } from "@/lib/api";
import { verifyEmail } from "@/lib/auth-service";
import { recordAudit } from "@/lib/auth-tokens";

const schema = z.object({ token: z.string().min(16) });

export async function POST(req: NextRequest) {
  try {
    const body = await parseJson(req, schema);
    const result = await verifyEmail(body);
    if (!result.ok) {
      const messages: Record<typeof result.code, string> = {
        invalid_token: "This confirmation link is not valid.",
        expired: "This confirmation link has expired. Sign in and request a new one.",
        unknown_user: "This confirmation link is not valid.",
      };
      return fail(messages[result.code], result.code === "expired" ? 410 : 400);
    }

    if (!result.alreadyVerified) {
      await recordAudit({ action: "auth.email_verified", entityType: "user" });
    }
    return ok({ message: "Email confirmed. Alert emails will now reach you.", alreadyVerified: result.alreadyVerified });
  } catch (err) {
    return handleApiError(err);
  }
}
