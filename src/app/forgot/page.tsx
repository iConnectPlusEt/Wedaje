import Link from "next/link";
import { requestPasswordHelp } from "@/app/actions/auth";
import { Notice } from "@/components/Notice";
import { getT } from "@/i18n";

export const metadata = { title: "Forgot password | Wedaj" };

export default async function ForgotPage({ searchParams }: { searchParams: Promise<{ sent?: string; error?: string }> }) {
  const { sent, error } = await searchParams;
  const { t } = await getT();
  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="text-2xl font-bold">{t("fp.title")}</h1>
      {sent ? (
        <p className="card" data-testid="help-sent">{t("fp.sent")}</p>
      ) : (
        <>
          <p>{t("fp.text")}</p>
          <Notice error={error} />
          <form action={requestPasswordHelp} className="card">
            <div className="field">
              <label className="label" htmlFor="contact">{t("su.phone")}</label>
              <input id="contact" name="contact" type="text" inputMode="tel" required autoComplete="username" placeholder="09XX XXX XXX" />
            </div>
            <button className="btn btn-primary w-full">{t("fp.send")}</button>
          </form>
        </>
      )}
      <p className="text-center"><Link href="/login" className="text-brand underline">{t("fp.back")}</Link></p>
    </div>
  );
}
