import Link from "next/link";
import { submitVerification } from "@/app/actions/profile";
import { Notice } from "@/components/Notice";
import { getT } from "@/i18n";
import { requireUser } from "@/lib/auth";

export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ error?: string; notice?: string }> }) {
  const user = await requireUser("/verify");
  const { error, notice } = await searchParams;
  const { t } = await getT();

  if (user.verificationStatus === "APPROVED") {
    return (
      <div className="mx-auto max-w-md space-y-4">
        <Notice notice={t("verify.approved")} />
        <Link href="/companions" className="btn btn-primary">{t("nav.browse")}</Link>
      </div>
    );
  }
  if (user.verificationStatus === "PENDING") {
    return (
      <div className="mx-auto max-w-md" data-testid="verify-pending">
        <h1 className="mb-4 text-2xl font-bold">{t("verify.title")}</h1>
        <Notice notice={t("verify.pending")} />
        <p className="muted">{notice === "submitted" ? "" : ""}</p>
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-md">
      <h1 className="mb-2 text-2xl font-bold">{t("verify.title")}</h1>
      <p className="mb-4">{t("verify.text")}</p>
      {user.verificationStatus === "REJECTED" && (
        <Notice error="We couldn't verify that ID. Please upload clearer photos." />
      )}
      <Notice error={error} />
      <form action={submitVerification} encType="multipart/form-data" className="card">
        <div className="field">
          <label className="label" htmlFor="idType">{t("verify.idType")}</label>
          <select id="idType" name="idType" defaultValue="FAYDA">
            <option value="FAYDA">Fayda national ID</option>
            <option value="PASSPORT">Passport (visitors)</option>
          </select>
        </div>
        <div className="field">
          <label className="label" htmlFor="idImage">{t("verify.idPhoto")}</label>
          <input id="idImage" name="idImage" type="file" accept="image/*" capture="environment" required />
        </div>
        <div className="field">
          <label className="label" htmlFor="selfie">{t("verify.selfie")}</label>
          <input id="selfie" name="selfie" type="file" accept="image/*" capture="user" required />
        </div>
        <div className="field">
          <label className="label" htmlFor="trustedContact">{t("verify.trustedContact")}</label>
          <input id="trustedContact" name="trustedContact" type="tel" placeholder="09XX XXX XXX" />
        </div>
        <button className="btn btn-primary w-full">{t("verify.submit")}</button>
      </form>
    </div>
  );
}
