import { redirect } from "next/navigation";
import { CompanionForm } from "@/components/CompanionForm";
import { Notice } from "@/components/Notice";
import { COMPANION_STEPS, SignupSteps } from "@/components/SignupSteps";
import { getT } from "@/i18n";
import { requireUser } from "@/lib/auth";

export default async function BecomeCompanionPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireUser("/become-companion");
  // Companions who already applied edit everything on their Profile page.
  if (user.profile && (user.verificationStatus === "PENDING" || user.verificationStatus === "APPROVED")) redirect("/profile");
  const { error } = await searchParams;
  const { lang } = await getT();
  return (
    <div className="mx-auto max-w-md">
      <SignupSteps steps={COMPANION_STEPS} current={1} />
      <h1 className="mb-1 text-2xl font-bold">About you</h1>
      <p className="mb-4 muted">This is what customers see. You can change it any time.</p>
      <Notice error={error} />
      <CompanionForm p={user.profile} lang={lang} needsPhoto={!user.photo && !user.pendingPhoto} editing={false} />
    </div>
  );
}
