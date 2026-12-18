import Link from "next/link";
import { DraftSaver } from "@/components/DraftSaver";
import { SubmitButton } from "@/components/SubmitButton";
import { signupStart } from "@/app/actions/auth";
import { PasswordInput } from "@/components/PasswordInput";
import { COMPANION_STEPS, SignupSteps } from "@/components/SignupSteps";
import { getT } from "@/i18n";
import { safeNext } from "@/app/actions/helpers";
import { inviterFor, normalizeInvite } from "@/lib/invites";

// Phone (any spacing, optional +251) or an email address. The server checks it again.
// Browsers compile `pattern` with the `v` flag, so brackets and dashes inside a character class are escaped.
const CONTACT_PATTERN = "^[\\s\\d+\\(\\)\\-]{9,18}$|^[^@\\s]+@[^@\\s]+\\.[A-Za-z]{2,}$";

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ error?: string; as?: string; next?: string; name?: string; invite?: string }> }) {
  const { as, next, name, invite } = await searchParams;
  const inviter = await inviterFor(invite);
  const { t } = await getT();
  const companion = as === "companion";
  const back = next ? safeNext(next, "") : "";
  return (
    <div className="mx-auto max-w-md">
      {companion && <SignupSteps steps={COMPANION_STEPS} current={0} />}
      <h1 className="mb-1 text-2xl font-bold">{companion ? t("su.titleCompanion") : t("su.title")}</h1>
      <p className="mb-4 muted">{companion ? t("su.subCompanion") : t("su.sub")}</p>
      {inviter && <p className="mb-3 rounded-2xl bg-brand-soft px-4 py-3 text-sm font-medium text-brand-dark" data-testid="invited-by">{t("inv.invitedBy").replace("{name}", inviter.name)}</p>}
      <form action={signupStart} className="card" id="signup-form" data-analytics-form="signup">
        {inviter && <input type="hidden" name="invite" value={normalizeInvite(invite)!} />}
        <DraftSaver formId="signup-form" resumeMessage={t("su.resumeDraft")} />
        {back && <input type="hidden" name="next" value={back} />}
        <fieldset className="field">
          <legend className="label">{t("su.iWant")}</legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <label className="flex min-h-12 items-center gap-2 rounded-2xl border-2 border-line bg-white p-3 has-[:checked]:border-brand">
              <input type="radio" name="as" value="customer" defaultChecked={!companion} className="h-5 w-5" data-analytics-event="signup_role_customer" />
              <span><strong className="block">{t("su.book")}</strong><span className="block text-xs text-muted">{t("su.bookHelp")}</span></span>
            </label>
            <label className="flex min-h-12 items-center gap-2 rounded-2xl border-2 border-line bg-white p-3 has-[:checked]:border-brand">
              <input type="radio" name="as" value="companion" defaultChecked={companion} className="h-5 w-5" data-analytics-event="signup_role_companion" />
              <span><strong className="block">{t("su.be")}</strong><span className="block text-xs text-muted">{t("su.beHelp")}</span></span>
            </label>
          </div>
        </fieldset>
        <p className="-mt-2 mb-4 rounded-xl bg-soft p-3 text-sm text-muted" role="note">{t("su.visibilityHint")}</p>
        <div className="field">
          <label className="label" htmlFor="name">{t("su.name")}</label>
          <input id="name" name="name" type="text" required minLength={2} maxLength={40} autoComplete="given-name" defaultValue={name ?? ""} />
        </div>
        <div className="field">
          <label className="label" htmlFor="contact">{t("su.phone")}</label>
          <input id="contact" name="contact" type="text" required autoComplete="username" placeholder="09XX XXX XXX or name@email.com"
            pattern={CONTACT_PATTERN} title={t("su.phoneHelp")} aria-describedby="contact-help" />
          <p id="contact-help" className="mt-1 text-xs muted">{t("su.phoneHelp")}</p>
        </div>
        <PasswordInput id="password" name="password" label={t("su.password")} show={t("su.show")} autoComplete="new-password" />
        <p className="-mt-2 mb-3 text-xs muted">{t("su.passwordHelp")}</p>
        <SubmitButton label={t("su.continue")} pending={t("common.sending")} analyticsEvent="signup_continue" />
        <p className="mt-3 text-center text-xs muted">{t("su.agree")} <Link href="/terms" className="underline">{t("legal.terms")}</Link> · <Link href="/privacy" className="underline">{t("legal.privacy")}</Link></p>
      </form>
      <p className="mt-4 text-center"><Link href={`/login${back ? `?next=${encodeURIComponent(back)}` : ""}`} className="text-brand underline" data-analytics-event="signup_have_account">{t("su.have")}</Link></p>
    </div>
  );
}
