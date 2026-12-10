import { redirect } from "next/navigation";
import { CompanionForm } from "@/components/CompanionForm";
import { COMPANION_STEPS, SignupSteps } from "@/components/SignupSteps";
import { getT } from "@/i18n";
import { requireUser } from "@/lib/auth";

export default async function BecomeCompanionPage() {
  const user = await requireUser("/become-companion");
  // Companions who already applied edit everything on their Profile page.
  if (user.profile && (user.verificationStatus === "PENDING" || user.verificationStatus === "APPROVED")) redirect("/profile");
  
  const { t, lang } = await getT();
  return (
    <div className="mx-auto max-w-md">
      <SignupSteps steps={COMPANION_STEPS} current={1} />
      <h1 className="mb-1 text-2xl font-bold">{t("cf.title")}</h1>
      <p className="mb-4 muted">{t("cf.sub")}</p>
      <p className="mb-4 rounded-xl border border-line bg-soft p-3 text-sm" role="note">{t("cf.signupHint")}</p>
      <CompanionForm p={user.profile} lang={lang} needsPhoto={!user.photo && !user.pendingPhoto} editing={false} t={t} />
    </div>
  );
}
