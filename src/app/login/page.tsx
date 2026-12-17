import Link from "next/link";
import { login } from "@/app/actions/auth";
import { PasswordInput } from "@/components/PasswordInput";
import { getT } from "@/i18n";
import { DEMO_MODE } from "@/lib/config";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; next?: string }> }) {
  const { next } = await searchParams;
  const { t } = await getT();
  return (
    <div className="mx-auto max-w-md">
      <h1 className="mb-4 text-2xl font-bold">{t("auth.loginTitle")}</h1>
      <form action={login} className="card" data-analytics-form="login">
        <input type="hidden" name="next" value={next ?? "/dashboard"} />
        <div className="field">
          <label className="label" htmlFor="contact">{t("auth.phoneOrEmail")}</label>
          <input id="contact" name="contact" type="text" required autoComplete="username" />
        </div>
        <PasswordInput id="password" name="password" label={t("auth.password")} show={t("su.show")} autoComplete="current-password" minLength={1} />
        <p className="-mt-2 mb-4 text-right text-sm"><Link href="/forgot" className="text-brand underline" data-analytics-event="login_forgot_password">{t("fp.link")}</Link></p>
        <button className="btn btn-primary w-full" data-analytics-event="login_submit">{t("auth.loginTitle")}</button>
      </form>
      <p className="mt-4 text-center"><Link href={next && next !== "/dashboard" ? `/signup?next=${encodeURIComponent(next)}` : "/signup"} className="text-brand underline" data-analytics-event="signup_have_account">{t("auth.noAccount")}</Link></p>
      {DEMO_MODE && (
        <div className="card mt-6 text-sm">
          <p className="mb-2 font-bold">Demo logins (password <code>wedaj-demo-2026</code>)</p>
          <ul className="space-y-1">
            <li>Customer: <code>sara@wedaj.demo</code> or <code>michael@wedaj.demo</code></li>
            <li>Local friend: <code>0911000001</code> (Hanna) · <code>0911000002</code> (Dawit)</li>
            <li>Admin: <code>admin@wedaj.demo</code></li>
          </ul>
        </div>
      )}
    </div>
  );
}
