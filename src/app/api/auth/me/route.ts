import { getCurrentSession } from "@/lib/session";
import { ok, fail } from "@/lib/api";

export async function GET() {
  const session = await getCurrentSession();
  if (!session) return fail("Unauthorized", 401);
  return ok({ user: session.user });
}
