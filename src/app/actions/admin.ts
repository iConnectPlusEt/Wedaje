"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { audit, requireAdmin } from "@/lib/auth";
import { adminPaymentAction } from "@/lib/bookings";
import { deleteVerificationImage } from "@/lib/adapters/id-check";
import { EscrowError } from "@/lib/escrow";
import { backWith, str } from "./helpers";

export async function reviewVerificationAction(form: FormData) {
  const admin = await requireAdmin();
  const v = await db.verification.findUnique({ where: { id: str(form, "verificationId") } });
  if (!v || v.status !== "PENDING") backWith("/admin", "error", "That application was already reviewed.");
  const approve = str(form, "decision") === "approve";
  await deleteVerificationImage(v.idImage);
  await deleteVerificationImage(v.selfie);
  await db.$transaction([
    db.verification.update({
      where: { id: v.id },
      data: { status: approve ? "APPROVED" : "REJECTED", reviewerId: admin.id, reviewedAt: new Date(), idImage: null, selfie: null, note: str(form, "note") || null },
    }),
    db.user.update({ where: { id: v.userId }, data: { verificationStatus: approve ? "APPROVED" : "REJECTED" } }),
  ]);
  await audit(admin.id, approve ? "verification.approve" : "verification.reject", v.userId);
  redirect("/admin");
}

export async function resolveAlertAction(form: FormData) {
  const admin = await requireAdmin();
  const id = str(form, "alertId");
  await db.safetyAlert.update({ where: { id }, data: { status: "RESOLVED" } });
  await audit(admin.id, "alert.resolve", id);
  redirect("/admin");
}

export async function reportStatusAction(form: FormData) {
  const admin = await requireAdmin();
  const id = str(form, "reportId");
  const status = str(form, "status") === "RESOLVED" ? "RESOLVED" : "ANSWERED";
  const report = await db.report.findUniqueOrThrow({ where: { id } });
  await db.report.update({ where: { id }, data: { status, answeredAt: report.answeredAt ?? new Date() } });
  await audit(admin.id, `report.${status.toLowerCase()}`, id);
  redirect("/admin");
}

export async function paymentAction(form: FormData) {
  const admin = await requireAdmin();
  const id = str(form, "paymentId");
  const action = str(form, "action");
  const event = action === "release" ? "ADMIN_RELEASE" : action === "refund" ? "ADMIN_REFUND" : "REPORT_FILED";
  try {
    await adminPaymentAction(id, event);
  } catch (e) {
    if (e instanceof EscrowError) backWith("/admin", "error", e.message);
    throw e;
  }
  await audit(admin.id, `payment.${action}`, id);
  redirect("/admin");
}

export async function userAction(form: FormData) {
  const admin = await requireAdmin();
  const id = str(form, "userId");
  if (id === admin.id) backWith("/admin", "error", "You can't change your own account here.");
  const action = str(form, "action");
  const user = await db.user.findUniqueOrThrow({ where: { id } });
  if (action === "strike") {
    const strikes = user.strikes + 1;
    // Strike policy: 1 = warning, 2 = suspension (unavailable), 3 = ban.
    await db.user.update({ where: { id }, data: { strikes, banned: strikes >= 3 } });
    if (strikes === 2) await db.companionProfile.updateMany({ where: { userId: id }, data: { available: false } });
  } else if (action === "ban") {
    await db.user.update({ where: { id }, data: { banned: true } });
  } else if (action === "unban") {
    await db.user.update({ where: { id }, data: { banned: false } });
  }
  await audit(admin.id, `user.${action}`, id);
  redirect("/admin");
}
