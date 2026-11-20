import { paymentsMode } from "@/lib/config";
export const metadata = { title: "Safety | Wedaj" };

const LAYERS = [
  { h: "Before you meet", items: ["Everyone shows a Fayda ID (or passport) and a live selfie.", "Companions choose their customers and can say no without giving a reason.", "People who break the rules are blocked by ID, phone and device."] },
  { h: "While you meet", items: ["Only in busy public places, between 8 am and 9 pm. Places our team hasn't checked yet must end by 6 pm, before dark.", "Both people check in with the venue code. Staff know about the booking.", "A code phrase tells venue staff you want to leave. A safety timer checks on companions halfway.", "The SOS button alerts our safety team, venue staff and your trusted contact."] },
  { h: "If something goes wrong", items: ["A person on the Wedaj safety team reads every report and replies as soon as possible. You will be believed.", "We help you first, keep evidence, and contact the police only if you want us to."] },
  { h: "Your information", items: ["ID photos are seen only by the safety team and deleted once checked.", "Phone numbers are never shared. Chat blocks numbers and links so you stay protected.", "You can ask us to delete your data."] },
];

export default function SafetyPage() {
  const layers = LAYERS.map((l) => (l.h === "If something goes wrong" && paymentsMode() !== "off" ? { ...l, items: [l.items[0], "The payment is frozen while we look into it.", ...l.items.slice(1)] } : l));
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-2 text-3xl font-bold">Your safety comes first</h1>
      <p className="mb-6 text-lg">Wedaj is strictly platonic friendship and company. Here is how we protect you at every step.</p>
      <div className="space-y-4">
        {layers.map((l) => (
          <section key={l.h} className="card">
            <h2 className="mb-2 text-xl font-bold text-brand">{l.h}</h2>
            <ul className="list-disc space-y-1 pl-5">
              {l.items.map((i) => <li key={i}>{i}</li>)}
            </ul>
          </section>
        ))}
      </div>
      <section className="card mt-4 border-danger/40">
        <h2 className="mb-2 text-xl font-bold text-danger">Never offered, never tolerated</h2>
        <p>Romance, physical contact, overnight stays, meetings in homes or hotel rooms. Asking for any of these means a permanent ban.</p>
      </section>
    </div>
  );
}
