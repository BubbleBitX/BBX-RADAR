import { getCurrentSession } from "./session";
import { fail } from "./api";

export async function requireUser() {
  const session = await getCurrentSession();
  if (!session) return { error: fail("Unauthorized", 401) as ReturnType<typeof fail> };
  return { session };
}

export async function requireAdmin() {
  const result = await requireUser();
  if ("error" in result) return result;
  if (result.session.user.role !== "admin") return { error: fail("Forbidden", 403) };
  return result;
}
