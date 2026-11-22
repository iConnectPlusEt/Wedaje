import { LegalPage } from "@/components/LegalPage";
import { contactPhone, contactTelegram, telLink } from "@/lib/contact-info";

export const metadata = { title: "Contact | Wedaj", description: "Call or message the Wedaj team." };

export default function ContactPage() {
  const tg = contactTelegram();
  return (
    <LegalPage title="Contact us" amharic="የወዳጅ ቡድንን በስልክ ወይም በቴሌግራም ያግኙ፤ ከጠዋቱ 2 እስከ ምሽቱ 3 ሰዓት እንመልሳለን።">
      <section className="card space-y-3" data-testid="contact-card">
        <p className="text-lg">Phone: <a href={telLink()} className="font-bold text-brand underline">{contactPhone()}</a></p>
        <p className="text-lg">Telegram: <a href={tg.href} target="_blank" rel="noreferrer" className="font-bold text-brand underline">{tg.label}</a></p>
        <p className="text-sm text-muted">We answer 8 am to 9 pm, every day. Families of local friends are welcome to call; we would rather you ask than worry.</p>
        <p className="text-sm font-semibold text-danger">In danger, call the police first: <a href="tel:991" className="underline">991</a>.</p>
      </section>
      <p className="text-sm text-muted">Wedaj will never ask you to pay anyone outside the app, and never asks for your password or PIN.</p>
    </LegalPage>
  );
}
