import { NextRequest } from "next/server";
import { and, count, desc, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { alerts, products } from "@/db/schema";
import { handleApiError, ok } from "@/lib/api";
import { requireUser } from "@/lib/guards";

export async function GET(req: NextRequest) {
  try {
    const auth = await requireUser();
    if ("error" in auth) return auth.error;
    const url = new URL(req.url);
    const filter = url.searchParams.get("filter") ?? "all";
    const limit = Math.min(Number(url.searchParams.get("limit") ?? 50) || 50, 200);
    const db = getDb();

    const where =
      filter === "unread"
        ? and(eq(alerts.userId, auth.session.user.id), eq(alerts.isRead, false))
        : eq(alerts.userId, auth.session.user.id);

    const rows = await db
      .select({
        id: alerts.id,
        type: alerts.type,
        severity: alerts.severity,
        title: alerts.title,
        message: alerts.message,
        payloadJson: alerts.payloadJson,
        isRead: alerts.isRead,
        createdAt: alerts.createdAt,
        productId: alerts.productId,
        productTitle: products.title,
      })
      .from(alerts)
      .leftJoin(products, eq(alerts.productId, products.id))
      .where(where)
      .orderBy(desc(alerts.createdAt))
      .limit(limit);

    const [unread] = await db
      .select({ c: count() })
      .from(alerts)
      .where(and(eq(alerts.userId, auth.session.user.id), eq(alerts.isRead, false)));

    return ok({ alerts: rows, unreadCount: unread?.c ?? 0 });
  } catch (err) {
    return handleApiError(err);
  }
}
