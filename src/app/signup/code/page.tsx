import { redirect } from "next/navigation";
import { signupVerify } from "@/app/actions/auth";
import { Notice } from "@/components/Notice";
import { getT } from "@/i18n";
import { DEMO_MODE } from "@/lib/config";
import { getSession } from "@/lib/session";

export default async function CodePage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const { t } = await getT();
  const session = await getSession();
  if (!session.pending) redirect("/signup");
  return (
    <div className="mx-auto max-w-md">
      <h1 className="mb-4 text-2xl font-bold">{t("auth.code")}</h1>
      <Notice error={error} />
      {DEMO_MODE && (
        <p className="mb-4 rounded-xl bg-accent-soft p-3" data-testid="demo-code">
          {t("auth.demoCode")} <strong>{session.pending.code}</strong>
        </p>
      )}
      <form action={signupVerify} className="card">
        <div className="field">
          <input name="code" type="text" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required autoComplete="one-time-code" aria-label={t("auth.code")} />
        </div>
        <button className="btn btn-primary w-full">{t("auth.continue")}</button>
      </form>
    </div>
  );
}
