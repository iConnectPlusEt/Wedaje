import Link from "next/link";
import { requestPasswordResetAction } from "@/app/actions/auth";
import { emailDeliveryConfigured } from "@/lib/adapters/email";
import { getT } from "@/i18n";

export const metadata = { title: "Forgot password | Wedaj" };

export default async function ForgotPage({ searchParams }: { searchParams: Promise<{ sent?: string; unavailable?: string; error?: string }> }) {
  const { sent, unavailable, error } = await searchParams;
  const { t } = await getT();
  const configured = emailDeliveryConfigured();
  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="text-2xl font-bold">{t("fp.title")}</h1>
      {error && <p className="notice notice-error" role="alert">{error}</p>}
      {sent ? (
        <p className="card" data-testid="help-sent">{t("fp.sent")}</p>
      ) : unavailable || !configured ? (
        <p className="card" role="status">{t("fp.unavailable")} <Link href="/contact" className="text-brand underline">{t("fp.contactSupport")}</Link></p>
      ) : (
        <>
          <p>{t("fp.text")}</p>
          <form action={requestPasswordResetAction} className="card">
            <div className="field">
              <label className="label" htmlFor="email">{t("fp.email")}</label>
              <input id="email" name="email" type="email" required autoComplete="email" maxLength={254} />
            </div>
            <button className="btn btn-primary w-full">{t("fp.send")}</button>
          </form>
        </>
      )}
      <p className="text-center"><Link href="/login" className="text-brand underline">{t("fp.back")}</Link></p>
    </div>
  );
}
