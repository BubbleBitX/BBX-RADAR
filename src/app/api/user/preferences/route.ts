import { NextRequest } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { users } from "@/db/schema";
import { ok, handleApiError, parseJson } from "@/lib/api";
import { requireUser } from "@/lib/guards";

const patchSchema = z.object({
  workspaceMode: z.enum(["shopping", "reseller"]),
});

export async function GET() {
  try {
    const auth = await requireUser();
    if ("error" in auth) return auth.error;
    return ok({ workspaceMode: auth.session.user.workspaceMode ?? "shopping" });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireUser();
    if ("error" in auth) return auth.error;
    const body = await parseJson(req, patchSchema);
    const db = getDb();
    await db
      .update(users)
      .set({ workspaceMode: body.workspaceMode, updatedAt: new Date() })
      .where(eq(users.id, auth.session.user.id));
    return ok({ workspaceMode: body.workspaceMode });
  } catch (err) {
    return handleApiError(err);
  }
}
