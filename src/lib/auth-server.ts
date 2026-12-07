import { redirect } from "next/navigation";
import { getCurrentSession } from "./session";

export async function requirePageUser() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");
  return session.user;
}

export async function requirePageAdmin() {
  const user = await requirePageUser();
  if (user.role !== "admin") redirect("/dashboard");
  return user;
}
