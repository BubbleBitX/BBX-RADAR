import { eq, and } from "drizzle-orm";
import { getDb } from "@/db/client";
import { alerts } from "@/db/schema";
import { handleApiError, ok } from "@/lib/api";
import { requireUser } from "@/lib/guards";

export async function POST() {
  try {
    const auth = await requireUser();
    if ("error" in auth) return auth.error;
    const db = getDb();
    await db
      .update(alerts)
      .set({ isRead: true })
      .where(and(eq(alerts.userId, auth.session.user.id), eq(alerts.isRead, false)));
    return ok({ markedRead: true });
  } catch (err) {
    return handleApiError(err);
  }
}
