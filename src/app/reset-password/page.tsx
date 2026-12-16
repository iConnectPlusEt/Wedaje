import Link from "next/link";
import { createHash } from "node:crypto";
import { db } from "@/lib/db";
import { getT } from "@/i18n";
import { completePasswordResetAction } from "@/app/actions/auth";
import { PasswordInput } from "@/components/PasswordInput";

export const metadata = { title: "Choose a new password | Wedaj", referrer: "no-referrer" as const };
export const dynamic = "force-dynamic";

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string; error?: string }> }) {
  const { token = "", error } = await searchParams;
  const { t } = await getT();
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const reset = token.length >= 32 ? await db.passwordResetToken.findFirst({
    where: { tokenHash, usedAt: null, expiresAt: { gt: new Date() } },
    select: { id: true },
  }) : null;

  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="text-2xl font-bold">{t("fp.resetTitle")}</h1>
      {error && <p className="notice notice-error" role="alert">{error}</p>}
      {reset ? (
        <>
          <p>{t("fp.resetText")}</p>
          <form action={completePasswordResetAction} className="card space-y-4">
            <input type="hidden" name="token" value={token} />
            <PasswordInput id="password" name="password" label={t("fp.newPassword")} show={t("su.show")} autoComplete="new-password" maxLength={72} />
            <PasswordInput id="confirmPassword" name="confirmPassword" label={t("fp.confirmPassword")} show={t("su.show")} autoComplete="new-password" maxLength={72} />
            <button className="btn btn-primary w-full">{t("fp.savePassword")}</button>
          </form>
        </>
      ) : (
        <p className="card" role="status">{t("fp.invalid")}</p>
      )}
      <p className="text-center"><Link href="/forgot" className="text-brand underline">{t("fp.requestAnother")}</Link></p>
    </div>
  );
}
