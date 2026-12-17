import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata = { title: "How we verify | Wedaj" };

type Level = { name: string; what: string; who: string; done: boolean | null; href?: string };

export default async function VerificationPage() {
  const user = await getCurrentUser();
  const completed = user ? await db.booking.count({ where: { OR: [{ customerId: user.id }, { companionId: user.id }], status: "COMPLETED" } }) : 0;
  const levels: Level[] = [
    { name: "Phone or email", what: "You signed up with your own Ethiopian number or email.", who: "Everyone", done: user ? true : null },
    { name: "ID checked", what: "A person on the Wedaj team compares your Fayda ID or passport with a live selfie. You can separately choose to keep the images private until your account is deleted.", who: "Needed to book or to be booked", done: user ? user.verificationStatus === "APPROVED" : null, href: "/verify" },
    { name: "Photo checked", what: "Your profile photo is compared with your selfie before anyone can see it.", who: "Needed to show a photo", done: user ? !!user.photo : null, href: "/photo" },
    { name: "Trusted", what: "Several completed meetings and no open reports. Earned over time, never bought.", who: "Shown on profiles", done: user ? completed >= 3 : null },
  ];
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-bold">How we verify</h1>
      <ol className="space-y-3" data-testid="levels">
        {levels.map((l, i) => (
          <li key={l.name} className={`card flex items-start gap-3 ${l.done ? "border-brand" : ""}`}>
            <span aria-hidden="true" className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-bold ${l.done ? "bg-brand text-white" : "bg-soft"}`}>{l.done ? "✓" : i + 1}</span>
            <span className="flex-1 space-y-1">
              <strong className="block">{l.name}</strong>
              <span className="block text-sm">{l.what}</span>
              <span className="block text-xs muted">{l.who}</span>
            </span>
            {l.done === false && l.href && <Link href={l.href} className="text-sm font-semibold underline">Do this</Link>}
          </li>
        ))}
      </ol>
      <p className="rounded-xl bg-accent-soft p-3 text-sm"><strong>What we check, honestly:</strong> identity and face, by a person on our team. This is not a criminal background check, and nobody can promise a stranger is safe. That is why every meeting is in a public place, with check-in, a share link and SOS.</p>
    </div>
  );
}
