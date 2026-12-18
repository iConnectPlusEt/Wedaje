import Link from "next/link";
import { contactPhone, contactTelegram, telLink } from "@/lib/contact-info";
export const metadata = { title: "Safety | Wedaj", description: "How Wedaj keeps meetings platonic, public and safe." };

// Only what the product really does today. Nothing here may promise a feature that doesn't exist.
const LAYERS = [
  { h: "Before you meet", items: [
    "Every local friend shows an ID (Fayda or passport), a selfie and their date of birth to our safety team before customers can see them. Customers do the same before they can book.",
    "You can message first. Phone numbers, emails, social media handles and links are blocked in messages and profiles, so everything stays in Wedaj.",
    "Local friends choose who they meet and can say no without a reason. They can also limit meetings to daytime, to women, or to a maximum length.",
  ] },
  { h: "Where and when", items: [
    "Only public places: cafés, restaurants, parks, malls, museums. Never homes, offices or hotel rooms.",
    "Meetings are between 8 am and 9 pm.",
  ] },
  { h: "While you meet (on the booking page)", items: [
    "Share my meeting: send a trusted person a link with who, where and when.",
    "Check in with your phone's location when you arrive.",
    "A halfway \"I'm OK\" check. If it isn't answered, our safety team is alerted.",
    "Live location (optional): when you turn it on, the other person in the booking and anyone with your trusted-contact link can see your latest point on a map. It works while Wedaj is open, stops when the meeting ends, and is deleted 12 hours later. Either person can stop sharing at any time.",
    "SOS: hold the button for 2 seconds. The safety team gets your location, your trusted contact's link turns red, and you get buttons to call the police (991) or Wedaj. In danger, call the police first.",
    "\"I need to leave\": a quiet button. The safety team calls you with a reason to go; the other person sees nothing.",
    "Either person can leave at any time, without giving a reason.",
  ] },
  { h: "If something goes wrong", items: [
    "Report from the booking page, or contact us below. A person reads every report. You will be believed.",
    "Breaking the platonic rules means a permanent ban.",
  ] },
  { h: "What we can't promise", items: [
    "ID checks show who someone is; they can't guarantee how they will behave. Always meet in public, share your meeting, and trust your instincts.",
  ] },
];

export default function SafetyPage() {
  const tg = contactTelegram();
  return (
    <div className="mx-auto max-w-2xl" data-testid="safety-page">
      <h1 className="mb-2 text-3xl font-bold">Your safety comes first</h1>
      <p className="mb-6 text-lg">Wedaj is strictly platonic company. This is exactly what we do to protect you, nothing more and nothing less.</p>
      <div className="space-y-4">
        {LAYERS.map((l) => (
          <section key={l.h} className="card">
            <h2 className="mb-2 text-xl font-bold text-brand">{l.h}</h2>
            <ul className="list-disc space-y-1 pl-5">{l.items.map((i) => <li key={i}>{i}</li>)}</ul>
          </section>
        ))}
      </div>
      <section className="card mt-4" data-testid="safety-contact">
        <h2 className="mb-2 text-xl font-bold">Talk to the Wedaj safety team</h2>
        <p>Phone: <a className="font-semibold underline" href={telLink()}>{contactPhone()}</a> · Telegram: <a className="font-semibold underline" href={tg.href} target="_blank" rel="noreferrer">{tg.label}</a></p>
        <p className="mt-1 text-sm text-muted">Answered 8 am to 9 pm. In danger, call the police: <a href="tel:991" className="font-bold underline">991</a>.</p>
      </section>
      <section className="card mt-4 border-danger/40">
        <h2 className="mb-2 text-xl font-bold text-danger">Never offered, never tolerated</h2>
        <p>Romance, physical contact, overnight stays, meetings in homes or hotel rooms, or money beyond the agreed price. Asking for any of these means a permanent ban. See the <Link href="/terms" className="underline">Terms</Link>.</p>
      </section>
    </div>
  );
}
