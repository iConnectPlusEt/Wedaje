import Link from "next/link";
import { login } from "@/app/actions/auth";
import { Notice } from "@/components/Notice";
import { getT } from "@/i18n";
import { DEMO_MODE } from "@/lib/config";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; next?: string }> }) {
  const { error, next } = await searchParams;
  const { t } = await getT();
  return (
    <div className="mx-auto max-w-md">
      <h1 className="mb-4 text-2xl font-bold">{t("auth.loginTitle")}</h1>
      <Notice error={error} />
      <form action={login} className="card">
        <input type="hidden" name="next" value={next ?? "/dashboard"} />
        <div className="field">
          <label className="label" htmlFor="contact">{t("auth.phoneOrEmail")}</label>
          <input id="contact" name="contact" type="text" required autoComplete="username" />
        </div>
        <div className="field">
          <label className="label" htmlFor="password">{t("auth.password")}</label>
          <input id="password" name="password" type="password" required autoComplete="current-password" />
        </div>
        <button className="btn btn-primary w-full">{t("auth.loginTitle")}</button>
      </form>
      <p className="mt-4 text-center"><Link href="/signup" className="text-brand underline">{t("auth.noAccount")}</Link></p>
      {DEMO_MODE && (
        <div className="card mt-6 text-sm">
          <p className="mb-2 font-bold">Demo logins (password <code>wedaj-demo-2026</code>)</p>
          <ul className="space-y-1">
            <li>Customer: <code>sara@wedaj.demo</code> or <code>michael@wedaj.demo</code></li>
            <li>Companion: <code>0911000001</code> (Hanna) · <code>0911000002</code> (Dawit)</li>
            <li>Admin: <code>admin@wedaj.demo</code></li>
          </ul>
        </div>
      )}
    </div>
  );
}
