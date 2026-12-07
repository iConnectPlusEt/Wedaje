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

export const dynamic = "force-dynamic";
export const metadata = { title: "Conversation | Wedaj" };

export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  
  const user = await requireUser(`/messages/${id}`);
  const { t } = await getT();
  const c = await loadConversationFor(user, id).catch(() => null);
  if (!c) notFound();
  if (await isBlockedBetween(c.customerId, c.companionId) && !isAdmin(user)) notFound();
  await markRead(user, c.id);
  const iAmCustomer = c.customerId === user.id;
  const other = iAmCustomer ? c.companion : c.customer;
  const messages = await db.directMessage.findMany({ where: { conversationId: c.id }, orderBy: { createdAt: "asc" }, take: 300, select: { id: true, senderId: true, text: true, createdAt: true } });
  const quick = iAmCustomer ? [t("msg.q1"), t("msg.q2"), t("msg.q3"), t("msg.q4")] : [t("msg.c1"), t("msg.c2"), t("msg.c3"), t("msg.c4")];

  return (
    <div className="mx-auto max-w-2xl space-y-4 pb-4" data-testid="conversation">
      <header className="flex items-center gap-3 border-b border-line pb-3">
        <Link href="/messages" aria-label="Back to messages" className="flex h-10 w-10 items-center justify-center rounded-full bg-soft">←</Link>
        <Avatar name={other.name} hue={c.companion.profile?.avatarHue ?? 200} size={44} src={iAmCustomer ? photoUrl(user, c.companion) : null} />
        <div className="min-w-0 flex-1">
          <strong className="block">{other.name}</strong>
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
      <Thread conversationId={c.id} meId={user.id} quick={quick}
        initial={messages.map((m) => ({ ...m, createdAt: m.createdAt.toISOString() }))}
        labels={{ placeholder: t("msg.placeholder"), send: t("msg.send"), empty: t("msg.startEmpty"), privacy: t("msg.privacy"), banner: t("msg.banner"), sendAnyway: t("msg.sendAnyway"), edit: t("msg.edit") }} />
      {(c.customerId === user.id || c.companionId === user.id) && <BlockButton otherId={other.id} name={other.name.split(" ")[0]} back="/messages" />}
    </div>
  );
}
