import Link from "next/link";
import { supportPhone, supportTelegram } from "@/lib/contact-info";

export const metadata = { title: "Contact | Wedaj", description: "Call or message the Wedaj team. Parents and families are welcome to ask questions." };

export default function ContactPage() {
  const phone = supportPhone();
  const telegram = supportTelegram();
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-3xl font-bold">Talk to the Wedaj team</h1>
      <p className="text-lg">Questions about Wedaj, a booking, or whether it&apos;s right for someone in your family? A real person answers.</p>
      <section className="card space-y-2">
        <p><span className="font-bold">Phone:</span> <a className="text-brand underline" href={`tel:${phone.replace(/\s/g, "")}`}>{phone}</a></p>
        {telegram && <p><span className="font-bold">Telegram:</span> <a className="text-brand underline" href={`https://t.me/${telegram}`} rel="noopener">@{telegram}</a></p>}
        <p className="muted text-sm">Every day, 8 am to 9 pm Addis time.</p>
      </section>
      <section className="card border-danger/40">
        <h2 className="mb-1 text-xl font-bold text-danger">In danger right now?</h2>
        <p>Call the police on <a className="font-bold underline" href="tel:991">991</a>. If you are in a meeting, press the SOS button on your booking page as well.</p>
      </section>
      <p className="muted text-sm">See also <Link className="underline" href="/safety">Safety</Link>, <Link className="underline" href="/terms">Terms</Link> and <Link className="underline" href="/privacy">Privacy</Link>.</p>
    </div>
  );
}
