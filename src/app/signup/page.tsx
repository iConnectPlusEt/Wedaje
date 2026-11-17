import Link from "next/link";
import { signupStart } from "@/app/actions/auth";
import { Notice } from "@/components/Notice";
import { getT } from "@/i18n";

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const { t } = await getT();
  return (
    <div className="mx-auto max-w-md">
      <h1 className="mb-4 text-2xl font-bold">{t("auth.signupTitle")}</h1>
      <Notice error={error} />
      <form action={signupStart} className="card">
        <div className="field">
          <label className="label" htmlFor="name">{t("auth.name")}</label>
          <input id="name" name="name" type="text" required autoComplete="given-name" />
        </div>
        <div className="field">
          <label className="label" htmlFor="contact">{t("auth.phoneOrEmail")}</label>
          <input id="contact" name="contact" type="text" required autoComplete="username" placeholder="09XX XXX XXX" />
        </div>
        <div className="field">
          <label className="label" htmlFor="password">{t("auth.password")}</label>
          <input id="password" name="password" type="password" required minLength={8} autoComplete="new-password" />
        </div>
        <div className="field">
          <label className="label" htmlFor="gender">{t("auth.gender")}</label>
          <select id="gender" name="gender" defaultValue="UNSPECIFIED">
            <option value="FEMALE">{t("auth.female")}</option>
            <option value="MALE">{t("auth.male")}</option>
            <option value="UNSPECIFIED">{t("auth.preferNot")}</option>
          </select>
        </div>
        <label className="field flex items-center gap-3">
          <input type="checkbox" name="wantsCompanion" className="h-6 w-6" />
          <span>{t("auth.wantsCompanion")}</span>
        </label>
        <button className="btn btn-primary w-full">{t("auth.continue")}</button>
      </form>
      <p className="mt-4 text-center"><Link href="/login" className="text-brand underline">{t("auth.haveAccount")}</Link></p>
    </div>
  );
}
