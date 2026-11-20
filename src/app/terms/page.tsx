import Link from "next/link";
import { MIN_AGE } from "@/lib/constants";
import { feeRate } from "@/lib/fees";

export const metadata = { title: "Terms | Wedaj", description: "The rules everyone on Wedaj agrees to: strictly platonic, public places only, ID-verified, and the Wedaj fee." };

export default function TermsPage() {
  const fee = Math.round(feeRate() * 100);
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-3xl font-bold">Terms of use</h1>
      <p className="muted">Plain-language version for the pilot. A full version in Amharic and English, reviewed by an Ethiopian lawyer, will replace it before launch.</p>
      <section className="card space-y-2">
        <h2 className="text-xl font-bold text-brand">What Wedaj is</h2>
        <p>Wedaj connects people with verified locals for platonic company and activities in Addis Ababa: coffee, tours, events, learning and help. It is not a dating, romance or escort service.</p>
      </section>
      <section className="card space-y-2">
        <h2 className="text-xl font-bold text-brand">Everyone agrees to</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>Be {MIN_AGE} or older and use your own name, photo and ID.</li>
          <li>Meet only in busy public places, between 8 am and 9 pm. Never in homes, hotel rooms or overnight.</li>
          <li>Keep every meeting strictly platonic: no romance, no physical contact, no sexual requests.</li>
          <li>Keep contact details in the app until you meet. No phone numbers, social handles or links in chat or profiles.</li>
          <li>Never ask for or offer money outside the agreed price.</li>
        </ul>
        <p>Breaking these rules can mean a permanent ban, blocked by ID, phone and device.</p>
      </section>
      <section className="card space-y-2">
        <h2 className="text-xl font-bold text-brand">Prices and the Wedaj fee</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>Companions set their own price per hour. The full price is shown before you send a booking request.</li>
          <li>During the pilot, the customer pays the companion in person, in cash or Telebirr, at the meeting.</li>
          <li>After each completed meeting, the companion sends Wedaj {fee}% of the price by Telebirr and keeps {100 - fee}%. Nothing is owed for meetings that didn&apos;t happen.</li>
          <li>If a fee is more than 7 days late, the companion&apos;s profile is paused until it is paid.</li>
        </ul>
      </section>
      <section className="card space-y-2">
        <h2 className="text-xl font-bold text-brand">Cancelling and saying no</h2>
        <p>Companions can decline any request without giving a reason. Either person can cancel in the app before the meeting. Please cancel as early as you can.</p>
      </section>
      <section className="card space-y-2">
        <h2 className="text-xl font-bold text-brand">What verification means</h2>
        <p>A person on our team checks each ID against a live selfie. This confirms identity. It is not a criminal background check, and nobody can promise a stranger is safe. That is why every meeting is in public, with check-in and SOS. Read <Link className="underline" href="/verification">how we verify</Link>.</p>
      </section>
      <p className="muted text-sm">Questions? <Link className="underline" href="/contact">Contact us</Link>. See also <Link className="underline" href="/privacy">Privacy</Link>.</p>
    </div>
  );
}
