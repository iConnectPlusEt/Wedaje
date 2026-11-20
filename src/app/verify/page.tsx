import Link from "next/link";
import { submitVerification } from "@/app/actions/profile";
import { Notice } from "@/components/Notice";
import { PhotoInput } from "@/components/PhotoInput";
import { COMPANION_STEPS, CUSTOMER_STEPS, SignupSteps } from "@/components/SignupSteps";
import { requireUser } from "@/lib/auth";

export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireUser("/verify");
  const { error } = await searchParams;
  const companion = user.role === "COMPANION" || !!user.profile;
  const steps = companion ? COMPANION_STEPS : CUSTOMER_STEPS;

  if (user.verificationStatus === "APPROVED" || user.verificationStatus === "PENDING") {
    const approved = user.verificationStatus === "APPROVED";
    return (
      <div className="mx-auto max-w-md" data-testid={approved ? "verify-approved" : "verify-pending"}>
        <SignupSteps steps={steps} current={steps.length - 1} />
        <div className="card space-y-3 text-center">
          <p className="text-5xl" aria-hidden="true">{approved ? "✅" : "🎉"}</p>
          <h1 className="text-2xl font-bold">{approved ? "You're verified" : "Done! We're checking your ID"}</h1>
          <p>
            {approved
              ? companion ? "Customers can now see you and send you requests." : "You can book anyone on Wedaj."
              : companion
                ? "This usually takes a few hours. As soon as it's approved, customers see you on the home page."
                : "This usually takes a few hours. You can look around now and book once it's approved."}
          </p>
          <Link href={companion ? "/dashboard" : "/"} className="btn btn-primary w-full">
            {companion ? "Go to my dashboard" : "See companions"}
          </Link>
        </div>
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-md">
      <SignupSteps steps={steps} current={steps.length - 2} />
      <h1 className="mb-1 text-2xl font-bold">Verify it&apos;s you</h1>
      <p className="mb-4 muted">Everyone on Wedaj is checked, so both sides know who they meet. Only the safety team sees these photos, and we delete them after checking.</p>
      {user.verificationStatus === "REJECTED" && <Notice error="We couldn't read your ID. Please try again with clearer photos." />}
      <Notice error={error} />
      <form action={submitVerification} className="card">
        <PhotoInput name="idImage" label="Photo of your ID" hint="Fayda ID or passport. All corners visible." capture="environment" testId="id-photo" />
        <PhotoInput name="selfie" label="A selfie" hint="Your face, looking at the camera." capture="user" testId="selfie-photo" />
        <fieldset className="field">
          <legend className="label">I am a (as on your ID)</legend>
          <div className="grid grid-cols-2 gap-2">
            {[["FEMALE", "Woman"], ["MALE", "Man"]].map(([v, l]) => (
              <label key={v} className="flex min-h-12 items-center gap-2 rounded-2xl border-2 border-line bg-white p-3 has-[:checked]:border-brand">
                <input type="radio" name="gender" value={v} required defaultChecked={user.gender === v} className="h-5 w-5" />{l}
              </label>
            ))}
          </div>
        </fieldset>
        <input type="hidden" name="idType" value="FAYDA" />
        <button className="btn btn-primary w-full">Send for checking</button>
      </form>
    </div>
  );
}
