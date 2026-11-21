"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { verifySetupCode } from "@/lib/admin-setup";
import { backWith, str } from "./helpers";

/** One-time: lets the owner become the first admin with the ADMIN_SETUP_CODE. Works only while no admin exists. */
export async function claimAdminAction(form: FormData) {
  const user = await requireUser("/admin/claim");
  if (await db.user.count({ where: { role: "ADMIN" } })) return backWith("/admin/claim", "error", "An admin already exists. This page is closed.");
  if (!verifySetupCode(process.env.ADMIN_SETUP_CODE, str(form, "code"))) return backWith("/admin/claim", "error", "That setup code is not right.");
  await db.$transaction([
    db.user.update({ where: { id: user.id }, data: { role: "ADMIN", verificationStatus: "APPROVED" } }),
    db.auditLog.create({ data: { actorId: user.id, action: "admin.claim", target: user.id } }),
  ]);
  redirect("/admin");
}
