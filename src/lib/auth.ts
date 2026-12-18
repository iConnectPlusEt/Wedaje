import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "./db";
import { getSession } from "./session";

export const getCurrentUser = cache(async function getCurrentUser() {
  const session = await getSession();
  if (!session.userId) return null;
  const user = await db.user.findUnique({ where: { id: session.userId }, include: { profile: true } });
  if (!user || user.banned) return null;
  if ((session.sessionVersion ?? 0) !== user.sessionVersion) {
    await session.destroy();
    return null;
  }
  // "Last active" on profiles: refreshed at most every 10 minutes to keep page loads cheap.
  if (!user.lastActiveAt || Date.now() - user.lastActiveAt.getTime() > 10 * 60_000) {
    await db.user.update({ where: { id: user.id }, data: { lastActiveAt: new Date() } }).catch(() => {});
  }
  return user;
});

export type CurrentUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

export async function requireUser(next?: string) {
  const user = await getCurrentUser();
  if (!user) redirect(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
  return user;
}

export { isAdmin, adminAccounts, normalizePhone } from "./admin-access";
import { isAdmin } from "./admin-access";

export async function requireAdmin(next = "/admin") {
  const user = await requireUser(next);
  if (!isAdmin(user)) redirect("/");
  return user;
}

export async function audit(actorId: string, action: string, target: string) {
  await db.auditLog.create({ data: { actorId, action, target } });
}
