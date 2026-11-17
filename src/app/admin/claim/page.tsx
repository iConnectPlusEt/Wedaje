import { claimAdminAction } from "@/app/actions/claim";
import { Notice } from "@/components/Notice";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";
export const metadata = { title: "Set up the safety team | Wedaj" };

export default async function ClaimPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requireUser("/admin/claim");
  // The page does not exist once an admin has been set up, or when no setup code is configured.
  if (!process.env.ADMIN_SETUP_CODE || (await db.user.count({ where: { role: "ADMIN" } })) > 0) notFound();
  const { error } = await searchParams;
  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="text-2xl font-bold">Become the first admin</h1>
      <p className="muted">Enter the one-time setup code. This page closes as soon as an admin exists.</p>
      <Notice error={error} />
      <form action={claimAdminAction} className="card space-y-3">
        <label className="block font-semibold" htmlFor="code">Setup code</label>
        <input id="code" name="code" type="password" autoComplete="off" required />
        <button className="btn btn-primary w-full" data-testid="claim-submit">Claim admin access</button>
      </form>
    </div>
  );
}
