import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/Avatar";
import { getT } from "@/i18n";
import { requireUser } from "@/lib/auth";
import { isBlockedBetween } from "@/lib/blocks";
import { db } from "@/lib/db";
import { INTERESTS } from "@/lib/match";
import { photoUrl } from "@/lib/photos";
import { CATEGORIES, isCategory } from "@/lib/constants";

export const dynamic = "force-dynamic";
export const metadata = { title: "Customer profile | Wedaj" };

export default async function CustomerProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const viewer = await requireUser(`/customers/${id}`);
  const { lang } = await getT();
  if (viewer.role !== "COMPANION") notFound();

  const conversation = await db.conversation.findUnique({
    where: { customerId_companionId: { customerId: id, companionId: viewer.id } },
    include: { customer: true },
  });
  if (!conversation || await isBlockedBetween(id, viewer.id)) notFound();

  const customer = conversation.customer;
  const hasBooking = await db.booking.count({ where: { customerId: id, companionId: viewer.id } }) > 0;
  const photo = photoUrl(viewer, customer, hasBooking);
  const hue = 200;
  const activities = customer.likes.split(",").map((key) => key.trim()).filter(isCategory).map((key) => lang === "am" ? CATEGORIES[key].labelAm : CATEGORIES[key].label);
  const interests = customer.interests.split(",").map((key) => INTERESTS.find((item) => item.key === key)).filter((item) => !!item).map((item) => lang === "am" ? item.am : item.en);
  const languages = customer.prefLanguages.split(",").map((item) => item.trim()).filter(Boolean);

  return (
    <main className="mx-auto max-w-2xl space-y-5">
      <Link href={`/messages/${conversation.id}`} className="text-sm text-brand underline">← {lang === "am" ? "ወደ ውይይቱ ተመለስ" : "Back to conversation"}</Link>
      <section className="card flex items-center gap-4">
        <Avatar name={customer.name} hue={hue} size={72} src={photo} />
        <div className="min-w-0">
          <h1 className="text-2xl font-extrabold">{customer.name}</h1>
          {customer.verificationStatus === "APPROVED" && <span className="mt-1 inline-block rounded-full bg-brand/10 px-2.5 py-1 text-xs font-medium text-brand">{lang === "am" ? "መታወቂያ ተረጋግጧል" : "ID verified"}</span>}
        </div>
      </section>
      {!photo && <p className="rounded-xl bg-soft p-3 text-sm text-muted">{lang === "am" ? "የደንበኛው ፎቶ ከተያዘ ቆይታ በኋላ ለተረጋገጡ አጋሮች ይታያል።" : "A customer’s photo is shown to verified companions after a booking."}</p>}
      <section className="card space-y-4">
        <div><h2 className="text-lg font-bold">{lang === "am" ? "ስለ እነሱ" : `About ${customer.name}`}</h2><p className="text-sm text-muted">{lang === "am" ? "ይህ የግል መገለጫ ከእርስዎ ጋር ባለው ውይይት ብቻ ይታያል።" : "This private profile is only available to you from your conversation."}</p></div>
        {activities.length > 0 && <p><strong>{lang === "am" ? "ማድረግ የሚፈልጉት" : "Activities"}:</strong> {activities.join(" · ")}</p>}
        {interests.length > 0 && <p><strong>{lang === "am" ? "ፍላጎቶች" : "Interests"}:</strong> {interests.join(" · ")}</p>}
        {languages.length > 0 && <p><strong>{lang === "am" ? "ቋንቋዎች" : "Languages"}:</strong> {languages.join(" · ")}</p>}
        {!activities.length && !interests.length && !languages.length && <p className="text-sm text-muted">{lang === "am" ? "ገና የመገለጫ ዝርዝሮችን አላከሉም።" : "They haven’t added profile details yet."}</p>}
      </section>
    </main>
  );
}
