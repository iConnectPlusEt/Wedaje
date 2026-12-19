import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/Avatar";
import { Thread } from "@/components/Thread";
import { getT } from "@/i18n";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { loadConversationFor, markRead } from "@/lib/messages";
import { photoUrl } from "@/lib/photos";
import { formatEtb } from "@/lib/pricing";
import { BlockButton } from "@/components/BlockButton";
import { isBlockedBetween } from "@/lib/blocks";
import { isAdmin } from "@/lib/admin-access";
import { CATEGORIES, isCategory } from "@/lib/constants";
import { INTERESTS } from "@/lib/match";
import { acknowledgeMessagingRulesAction } from "@/app/actions/messages";
import { missingCustomerMessageProfile } from "@/lib/customer-message-profile";

export const dynamic = "force-dynamic";
export const metadata = { title: "Conversation | Wedaj" };

export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  
  const user = await requireUser(`/messages/${id}`);
  const { t, lang } = await getT();
  const c = await loadConversationFor(user, id).catch(() => null);
  if (!c) notFound();
  if (await isBlockedBetween(c.customerId, c.companionId) && !isAdmin(user)) notFound();
  await markRead(user, c.id);
  const iAmCustomer = c.customerId === user.id;
  const needsPolicyAcknowledgement = !user.platonicMessagingAcknowledgedAt;
  const missingMessageProfile = missingCustomerMessageProfile(user);
  const other = iAmCustomer ? c.companion : c.customer;
  const customerPhotoAllowed = !iAmCustomer && user.verificationStatus === "APPROVED" && await db.booking.count({ where: { customerId: c.customerId, companionId: c.companionId } }) > 0;
  const customerPhoto = !iAmCustomer ? photoUrl(user, c.customer, customerPhotoAllowed) : null;
  const customerLikes = c.customer.likes.split(",").map((key) => key.trim()).filter(isCategory).map((key) => lang === "am" ? CATEGORIES[key].labelAm : CATEGORIES[key].label);
  const customerInterests = c.customer.interests.split(",").map((key) => INTERESTS.find((item) => item.key === key)).filter((item) => !!item).map((item) => lang === "am" ? item.am : item.en);
  const customerLanguages = c.customer.prefLanguages.split(",").map((item) => item.trim()).filter(Boolean);
  const messages = await db.directMessage.findMany({ where: { conversationId: c.id }, orderBy: { createdAt: "asc" }, take: 300, select: { id: true, senderId: true, text: true, createdAt: true } });
  const quick = iAmCustomer ? [t("msg.q1"), t("msg.q2"), t("msg.q3"), t("msg.q4")] : [t("msg.c1"), t("msg.c2"), t("msg.c3"), t("msg.c4")];

  return (
    <div className="mx-auto max-w-2xl space-y-4 pb-4" data-testid="conversation">
      <header className="flex items-center gap-3 border-b border-line pb-3">
        <Link href="/messages" aria-label="Back to messages" className="flex h-10 w-10 items-center justify-center rounded-full bg-soft">←</Link>
        <Avatar name={other.name} hue={c.companion.profile?.avatarHue ?? 200} size={44} src={iAmCustomer ? photoUrl(user, c.companion) : customerPhoto} />
        <div className="min-w-0 flex-1">
          {iAmCustomer ? <Link href={`/companions/${c.companionId}`} className="block font-semibold hover:underline">{other.name}</Link> : <Link href={`/customers/${c.customerId}`} className="block font-semibold hover:underline">{other.name}</Link>}
          {iAmCustomer && c.companion.profile && <span className="block truncate text-xs text-muted">{c.companion.profile.headline || formatEtb(c.companion.profile.hourlyRate)}</span>}
        </div>
        {iAmCustomer && (
          user.verificationStatus === "APPROVED"
            ? <Link href={`/companions/${c.companionId}#book`} className="btn btn-primary !min-h-0 !py-2 text-sm" data-testid="thread-book">{t("msg.book")}</Link>
            : <Link href={`/companions/${c.companionId}`} className="btn btn-ghost !min-h-0 !py-2 text-sm">{t("msg.viewProfile")}</Link>
        )}
      </header>
      {iAmCustomer && user.verificationStatus !== "APPROVED" && (
        <p className="rounded-xl bg-accent-soft p-3 text-sm">{t("msg.verifyToBook")} <Link href="/verify" className="font-semibold underline">{t("pf.verifyMe")}</Link></p>
      )}
      {!iAmCustomer && (
        <section aria-label={lang === "am" ? "የደንበኛ መገለጫ" : "Customer profile"} className="rounded-2xl border border-line bg-soft p-4">
          <div className="flex items-start justify-between gap-3">
            <div><h2 className="font-semibold">{lang === "am" ? `ስለ ${c.customer.name}` : `About ${c.customer.name}`}</h2><p className="mt-1 text-xs text-muted">{lang === "am" ? "ይህ የግል መገለጫ በዚህ ውይይት ውስጥ ለእርስዎ ይታያል።" : "This private profile is visible to you in this conversation."}</p><Link href={`/customers/${c.customerId}`} className="mt-2 inline-block text-sm font-semibold text-brand underline">{t("msg.viewProfile")}</Link></div>
            {c.customer.verificationStatus === "APPROVED" && <span className="shrink-0 rounded-full bg-brand/10 px-2.5 py-1 text-xs font-medium text-brand">{lang === "am" ? "መታወቂያ ተረጋግጧል" : "ID verified"}</span>}
          </div>
          {(customerLikes.length > 0 || customerInterests.length > 0 || customerLanguages.length > 0) ? <div className="mt-3 space-y-2 text-sm">
            {customerLikes.length > 0 && <p><strong>{lang === "am" ? "ማድረግ የሚፈልጉት" : "Activities"}:</strong> {customerLikes.join(" · ")}</p>}
            {customerInterests.length > 0 && <p><strong>{lang === "am" ? "ፍላጎቶች" : "Interests"}:</strong> {customerInterests.join(" · ")}</p>}
            {customerLanguages.length > 0 && <p><strong>{lang === "am" ? "ቋንቋዎች" : "Languages"}:</strong> {customerLanguages.join(" · ")}</p>}
          </div> : <p className="mt-3 text-sm text-muted">{lang === "am" ? "ገና የመገለጫ ዝርዝሮችን አላከሉም።" : "They haven’t added profile details yet."}</p>}
          {!customerPhotoAllowed && <p className="mt-3 border-t border-line pt-3 text-xs text-muted">{lang === "am" ? "የመገለጫ ፎቶ የሚታየው ከተያዘ ቆይታ በኋላ ብቻ ነው።" : "Their profile photo is visible only after a booking."}</p>}
        </section>
      )}
      {needsPolicyAcknowledgement && (
        <section className="card space-y-3 border-2 border-brand/20 bg-brand-soft" data-testid="platonic-message-consent">
          <div><h2 className="font-bold">{t("msg.rulesTitle")}</h2><p className="mt-1 text-sm">{t("msg.rulesText")}</p></div>
          {missingMessageProfile.length > 0 ? (
            <div className="space-y-2 text-sm" role="status">
              <p>{t("msg.rulesProfileMissing")}</p>
              <Link href="/profile?complete=message#message-profile" className="inline-block font-semibold text-brand underline">{t("msg.rulesProfileAction")}</Link>
            </div>
          ) : (
            <form action={acknowledgeMessagingRulesAction} className="space-y-3">
              <input type="hidden" name="conversationId" value={c.id} />
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" name="agree" required className="mt-0.5" />
                <span>{t("msg.rulesAgree")}</span>
              </label>
              <button className="btn btn-primary w-full sm:w-auto" data-testid="acknowledge-message-rules">{t("msg.rulesAccept")}</button>
            </form>
          )}
        </section>
      )}
      <Thread conversationId={c.id} meId={user.id} quick={quick}
        initial={messages.map((m) => ({ ...m, createdAt: m.createdAt.toISOString() }))}
        canSend={!needsPolicyAcknowledgement}
        labels={{ placeholder: t("msg.placeholder"), send: t("msg.send"), empty: t("msg.startEmpty"), privacy: t("msg.privacy"), banner: t("msg.banner"), sendAnyway: t("msg.sendAnyway"), edit: t("msg.edit"), rulesFirst: t("msg.rulesFirst") }} />
      {(c.customerId === user.id || c.companionId === user.id) && <BlockButton otherId={other.id} name={other.name.split(" ")[0]} back="/messages" />}
    </div>
  );
}
