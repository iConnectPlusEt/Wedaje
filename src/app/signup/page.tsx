import Link from "next/link";
import { signupStart } from "@/app/actions/auth";
import { Notice } from "@/components/Notice";
import { COMPANION_STEPS, CUSTOMER_STEPS, SignupSteps } from "@/components/SignupSteps";

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ error?: string; as?: string }> }) {
  const { error, as } = await searchParams;
  const companion = as === "companion";
  return (
    <div className="mx-auto max-w-md">
      <SignupSteps steps={companion ? COMPANION_STEPS : CUSTOMER_STEPS} current={0} />
      <h1 className="mb-1 text-2xl font-bold">{companion ? "Earn as a companion" : "Create your free account"}</h1>
      <p className="mb-4 muted">{companion ? "Meet people for coffee or a walk in Addis, and get paid." : "Takes one minute."}</p>
      <Notice error={error} />
      <form action={signupStart} className="card">
        <fieldset className="field">
          <legend className="label">I want to</legend>
          <div className="grid grid-cols-2 gap-2">
            <label className="flex min-h-12 items-center gap-2 rounded-2xl border-2 border-line bg-white p-3 has-[:checked]:border-brand">
              <input type="radio" name="as" value="customer" defaultChecked={!companion} className="h-5 w-5" />
              <span>Book company</span>
            </label>
            <label className="flex min-h-12 items-center gap-2 rounded-2xl border-2 border-line bg-white p-3 has-[:checked]:border-brand">
              <input type="radio" name="as" value="companion" defaultChecked={companion} className="h-5 w-5" />
              <span>Be a companion</span>
            </label>
          </div>
        </fieldset>
        <div className="field">
          <label className="label" htmlFor="name">First name</label>
          <input id="name" name="name" type="text" required autoComplete="given-name" />
        </div>
        <div className="field">
          <label className="label" htmlFor="contact">Phone number (or email)</label>
          <input id="contact" name="contact" type="text" inputMode="tel" required autoComplete="username" placeholder="09XX XXX XXX" />
        </div>
        <div className="field">
          <label className="label" htmlFor="password">Password (8+ characters)</label>
          <input id="password" name="password" type="password" required minLength={8} autoComplete="new-password" />
        </div>
        <button className="btn btn-primary w-full">Continue</button>
      </form>
      <p className="mt-4 text-center"><Link href="/login" className="text-brand underline">I already have an account</Link></p>
    </div>
  );
}
