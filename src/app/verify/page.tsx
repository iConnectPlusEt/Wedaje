import Link from "next/link";
import { submitVerification } from "@/app/actions/profile";
import { safeNext } from "@/app/actions/helpers";
import { Notice } from "@/components/Notice";
import { SubmitButton } from "@/components/FormGuard";
import { PhotoInput } from "@/components/PhotoInput";
import { COMPANION_STEPS, CUSTOMER_STEPS, SignupSteps } from "@/components/SignupSteps";
import { getT } from "@/i18n";
import { requireUser } from "@/lib/auth";

export const metadata = { title: "Verify your ID | Wedaj" };

export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ error?: string; next?: string }> }) {
  const user = await requireUser("/verify");
  const sp = await searchParams;
  const { t } = await getT();
  const next = sp.next ? safeNext(sp.next, "") : "";
  const companion = user.role === "COMPANION" || !!user.profile;
  const steps = companion ? COMPANION_STEPS : CUSTOMER_STEPS;
  const photoTexts = { ready: t("ph.ready"), done: t("ph.done"), tap: t("ph.tap") };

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
      {user.verificationStatus === "REJECTED" && <Notice trusted={{ error: t("vf.rejected") }} />}
      <Notice error={sp.error} />
      <form action={submitVerification} className="card">
        {next && <input type="hidden" name="next" value={next} />}
        <PhotoInput name="idImage" label={t("vf.idPhoto")} hint={t("vf.idHint")} capture="environment" testId="id-photo" texts={photoTexts} />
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
        <input type="hidden" name="idType" value="FAYDA" />
        <SubmitButton pendingText={t("vf.sending")}>{t("vf.send")}</SubmitButton>
      </form>
      <div className="mt-4 text-center" data-testid="verify-later">
        <Link href={next || (companion ? "/dashboard" : "/companions")} className="font-semibold text-brand underline">{t("vf.later")}</Link>
        <p className="mt-1 text-sm muted">{companion ? t("vf.laterComp") : t("vf.laterCust")}</p>
      </div>
    </div>
  );
}
