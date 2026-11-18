import { paymentsMode } from "@/lib/config";
export const metadata = { title: "About the job | Wedaj" };

export default function AboutTheJob() {
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-3xl font-bold">About the job: for companions and their families</h1>
      <p className="text-lg">A Wedaj companion spends time with verified people in public cafés and places in Addis Ababa: coffee, walks, city tours, conversation practice, and being a respectful guest at events.</p>
      <h2 className="text-xl font-bold text-brand">What it is not</h2>
      <p>It is not a romantic or sexual service. It is not a job abroad. There is no broker and no fee to join. If anyone asks you to pay to join, it is not us.</p>
      <h2 className="text-xl font-bold text-brand">How companions stay safe</h2>
      <ul className="list-disc space-y-2 pl-5">
        <li>Every customer is ID-verified. The companion chooses who to meet and can say no without giving a reason.</li>
        <li>Every meeting is in a public Safe Venue where staff know about the booking, in daylight, ending by 9 pm.</li>
        <li>{paymentsMode() === "off" ? "Companions can leave at any moment, no questions asked." : "Companions can leave at any moment and are still paid in full."}</li>
        <li>The Wedaj safety team sees every SOS alert and reads every report. In danger, call police: 991.</li>
      </ul>
      <h2 className="text-xl font-bold text-brand">Questions from families</h2>
      <p>Parents and guardians are welcome to call our team and visit our office. We would rather you ask than worry.</p>
    </div>
  );
}
