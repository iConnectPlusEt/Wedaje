import Link from "next/link";
import { DraftSaver } from "@/components/DraftSaver";
import { SubmitButton } from "@/components/SubmitButton";
import { submitVerification } from "@/app/actions/profile";
import { safeNext } from "@/app/actions/helpers";
import { Notice } from "@/components/Notice";
import { PhotoInput } from "@/components/PhotoInput";
import { COMPANION_STEPS, CUSTOMER_STEPS, SignupSteps } from "@/components/SignupSteps";
import { getT } from "@/i18n";
import { requireUser } from "@/lib/auth";
import { latestBirthDate } from "@/lib/constants";
import { currentLiveCode } from "@/lib/live-code";

export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ error?: string; next?: string }> }) {
  const user = await requireUser("/verify");
  const sp = await searchParams;
  const { t } = await getT();
  const next = sp.next ? safeNext(sp.next, "") : "";
  const companion = user.role === "COMPANION" || !!user.profile;
  const steps = companion ? COMPANION_STEPS : CUSTOMER_STEPS;
  const code = currentLiveCode(user.id);
  const photoTexts = { ready: t("ph.ready"), done: t("ph.done"), tap: t("ph.tap"), gallery: t("ph.gallery"), camera: t("ph.camera"), dark: t("photo.dark") };

  if (user.verificationStatus === "APPROVED" || user.verificationStatus === "PENDING") {
    const approved = user.verificationStatus === "APPROVED";
    const target = next || (companion ? "/dashboard" : "/");
    return (
      <div className="mx-auto max-w-md" data-testid={approved ? "verify-approved" : "verify-pending"}>
        <SignupSteps steps={steps} current={steps.length - 1} />
        <div className="card space-y-3 text-center">
          <p className="text-5xl" aria-hidden="true">{approved ? "✅" : "🎉"}</p>
          <h1 className="text-2xl font-bold">{approved ? t("vf.verified") : t("vf.checking")}</h1>
          <p>{approved ? (companion ? t("vf.compApproved") : t("vf.custApproved")) : companion ? t("vf.compPending") : t("vf.custPending")}</p>
          <Link href={target} className="btn btn-primary w-full">
            {next ? t("vf.continueBooking") : companion ? t("vf.toDashboard") : t("vf.seeCompanions")}
          </Link>
        </div>
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-md">
      <SignupSteps steps={steps} current={steps.length - 2} />
      <h1 className="mb-1 text-2xl font-bold">{t("vf.title")}</h1>
      <p className="mb-4 muted">{t("vf.intro")}</p>
      {user.verificationStatus === "REJECTED" && <Notice error={t("vf.rejected")} />}
      <form action={submitVerification} className="card" id="verify-form">
        <DraftSaver formId="verify-form" />
        {next && <input type="hidden" name="next" value={next} />}
        <PhotoInput name="idImage" label={t("vf.idPhoto")} hint={t("vf.idHint")} capture="environment" testId="id-photo" texts={photoTexts} />
        {/* The live-selfie code: written on paper and held in the selfie, so an old or stolen photo can't pass. */}
        <div className="mb-4 rounded-[var(--radius-stock)] border border-line bg-soft p-4 text-center" data-testid="live-code-box">
          <p className="text-sm font-semibold text-muted">{t("vf.codeTitle")}</p>
          <p className="my-1 text-5xl font-semibold tabular-nums tracking-[0.12em]" data-testid="live-code">{code}</p>
          <p className="text-sm">{t("vf.codeHelp")}</p>
          <p className="mt-1 text-xs text-muted">{t("vf.codeNew")}</p>
        </div>
        <input type="hidden" name="liveCode" value={code} />
        <PhotoInput name="selfie" label={t("vf.selfie")} hint={t("vf.selfieHint")} capture="user" testId="selfie-photo" texts={photoTexts} />
        <fieldset className="field">
          <legend className="label">{t("vf.iAm")}</legend>
          <div className="grid grid-cols-2 gap-2">
            {([["FEMALE", t("vf.woman")], ["MALE", t("vf.man")]] as const).map(([v, l]) => (
              <label key={v} className="flex min-h-12 items-center gap-2 rounded-2xl border-2 border-line bg-white p-3 has-[:checked]:border-brand">
                <input type="radio" name="gender" value={v} required defaultChecked={user.gender === v} className="h-5 w-5" />{l}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="field">
          <label className="label" htmlFor="birthDate">{t("vf.dob")}</label>
          <input id="birthDate" name="birthDate" type="date" required max={latestBirthDate()} min="1936-01-01"
            defaultValue={user.birthDate ? user.birthDate.toISOString().slice(0, 10) : ""} />
          <p className="mt-1 text-xs text-muted">{t("vf.dobHelp")}</p>
        </div>
        <label className="field flex items-start gap-2 text-sm" data-testid="id-consent" data-error-field="idConsent">
          <input type="checkbox" name="idConsent" required className="mt-1 h-5 w-5" />
          <span>{t("vf.consent")} <a href="/privacy" className="underline" target="_blank">{t("legal.privacy")}</a></span>
        </label>
        <label className="field flex items-start gap-2 text-sm" data-testid="id-retention-consent">
          <input type="checkbox" name="retainIdConsent" className="mt-1 h-5 w-5" />
          <span>{t("vf.retainConsent")}</span>
        </label>
        <input type="hidden" name="idType" value="FAYDA" />
        <SubmitButton label={t("vf.send")} pending={t("common.sending")} />
      </form>
    </div>
  );
}
