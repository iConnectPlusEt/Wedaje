import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { getT } from "@/i18n";
import { requireUser } from "@/lib/auth";
import { listConversations } from "@/lib/messages";
import { photoUrl } from "@/lib/photos";

export const dynamic = "force-dynamic";
export const metadata = { title: "Messages | Wedaj" };

export default async function MessagesPage() {
  const user = await requireUser("/messages");
  const { t } = await getT();
  const convos = await listConversations(user.id);
  const when = (d: Date) => new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Addis_Ababa", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(d);
  return (
    <div className="mx-auto max-w-2xl space-y-4" data-testid="inbox">
      <h1 className="text-3xl font-extrabold">{t("msg.title")}</h1>
      {convos.length === 0 ? (
        <div className="card space-y-3 text-center">
          <p className="text-muted">{t("msg.empty")}</p>
          <Link href="/companions" className="btn btn-primary">{t("msg.find")}</Link>
        </div>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-3xl border border-line bg-white">
          {convos.map((c) => (
            <li key={c.id}>
              <Link href={`/messages/${c.id}`} className="flex items-center gap-3 p-4 hover:bg-soft" data-testid="convo-row">
                <Avatar name={c.other.name} hue={c.hue} size={52} src={c.other.role === "COMPANION" ? photoUrl(user, c.other) : null} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <strong className={c.unread ? "text-ink" : ""}>{c.other.name}</strong>
                    {c.last && <span className="shrink-0 text-xs text-muted">{when(c.last.createdAt)}</span>}
                  </span>
                  <span className={`block truncate text-sm ${c.unread ? "font-semibold text-ink" : "text-muted"}`}>
                    {c.last ? `${c.last.senderId === user.id ? `${t("msg.you")} ` : ""}${c.last.text}` : t("msg.startEmpty")}
                  </span>
                </span>
                {c.unread && <span className="pill shrink-0 bg-accent text-white" data-testid="unread">{t("msg.new")}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
