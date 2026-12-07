import { handleApiError, ok } from "@/lib/api";
import { requireUser } from "@/lib/guards";
import { sendVerificationEmail } from "@/lib/auth-service";
import { getDb } from "@/db/client";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";

/** Re-sends the confirmation email for the signed-in account. */
export async function POST() {
  try {
    const auth = await requireUser();
    if ("error" in auth) return auth.error;

    const db = getDb();
    const [user] = await db
      .select({ id: users.id, email: users.email, name: users.name, emailVerifiedAt: users.emailVerifiedAt })
      .from(users)
      .where(eq(users.id, auth.session.user.id))
      .limit(1);
    if (!user) return ok({ message: "Nothing to confirm." });
    if (user.emailVerifiedAt) return ok({ message: "Your email is already confirmed.", alreadyVerified: true });

    const outcome = await sendVerificationEmail(user);
    return ok({
      message: outcome.sent
        ? "Confirmation email sent."
        : "Email sending is not configured, so no message was sent.",
      sent: outcome.sent,
      reason: outcome.reason,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
