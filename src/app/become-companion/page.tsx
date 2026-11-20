import { redirect } from "next/navigation";
import { CompanionForm } from "@/components/CompanionForm";
import { Notice } from "@/components/Notice";
import { COMPANION_STEPS, SignupSteps } from "@/components/SignupSteps";
import { getT } from "@/i18n";
import { requireUser } from "@/lib/auth";

export const metadata = { title: "Become a companion | Wedaj" };

export default async function BecomeCompanionPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireUser("/become-companion");
  // Companions who already applied edit everything on their Profile page.
  if (user.profile && (user.verificationStatus === "PENDING" || user.verificationStatus === "APPROVED")) redirect("/profile");
  const { error } = await searchParams;
  const { t, lang } = await getT();
  return (
    <div className="mx-auto max-w-md">
      <SignupSteps steps={COMPANION_STEPS} current={1} />
      <h1 className="mb-1 text-2xl font-bold">{t("cf.title")}</h1>
      <p className="mb-4 muted">{t("cf.sub")}</p>
      <Notice error={error} />
      <CompanionForm p={user.profile} lang={lang} needsPhoto={!user.photo && !user.pendingPhoto} editing={false} t={t} />
    </div>
  );
}
