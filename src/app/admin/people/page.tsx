// Safety team: everyone who signed up, searchable, with their approval status. Tap a person to review them.
import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatAddis } from "@/lib/time";
import { peopleWhere, PEOPLE_ROLES, PEOPLE_STATUSES, STATUS_LABEL, STATUS_STYLE, type PeopleFilter } from "@/lib/people";

export const dynamic = "force-dynamic";
export const metadata = { title: "People | Wedaj" };
const PAGE = 50;

export default async function PeoplePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin("/admin/people");
  const sp = await searchParams;
  const f: PeopleFilter = {
    q: (sp.q ?? "").trim().slice(0, 60),
    role: PEOPLE_ROLES.some((r) => r.key === sp.role) ? sp.role! : "all",
    status: PEOPLE_STATUSES.some((s) => s.key === sp.status) ? sp.status! : "all",
  };
  const page = Math.max(1, Math.floor(Number(sp.page) || 1));
  const where = peopleWhere(f);
  const [total, people, waiting] = await Promise.all([
    db.user.count({ where }),
    db.user.findMany({
      where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE,
      select: { id: true, name: true, role: true, phone: true, email: true, createdAt: true, verificationStatus: true, banned: true, strikes: true, photo: true, pendingPhoto: true,
        profile: { select: { avatarHue: true, available: true } }, _count: { select: { bookingsAsCustomer: true, bookingsAsCompanion: true } } },
    }),
    db.user.count({ where: peopleWhere({ q: "", role: "all", status: "PENDING" }) }),
  ]);
  const link = (o: Partial<PeopleFilter & { page: number }>) => {
    const p = new URLSearchParams();
    const m = { ...f, page: 1, ...o };
    if (m.q) p.set("q", m.q);
    if (m.role !== "all") p.set("role", m.role);
    if (m.status !== "all") p.set("status", m.status);
    if (m.page > 1) p.set("page", String(m.page));
    const qs = p.toString();
    return `/admin/people${qs ? `?${qs}` : ""}`;
  };
  const chip = (on: boolean) => `rounded-full px-3 py-1.5 text-sm font-semibold ${on ? "bg-ink text-white" : "bg-soft text-muted hover:text-ink"}`;
  const pages = Math.max(1, Math.ceil(total / PAGE));

  return (
    <div className="space-y-5" data-testid="people-admin">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href="/admin" className="text-sm text-brand underline">Back to the safety team page</Link>
          <h1 className="mt-1 text-2xl font-bold">People</h1>
          <p className="text-sm text-muted">Everyone who signed up. Open a person to see their profile and approve or reject it.</p>
        </div>
        {waiting > 0 && <Link href={link({ status: "PENDING", role: "all", q: "" })} className="btn btn-primary !min-h-0 !py-2">{waiting} waiting for an ID check</Link>}
      </div>

      <form action="/admin/people" className="flex gap-2" role="search">
        {f.role !== "all" && <input type="hidden" name="role" value={f.role} />}
        {f.status !== "all" && <input type="hidden" name="status" value={f.status} />}
        <label htmlFor="people-q" className="sr-only">Search by name, phone or email</label>
        <input id="people-q" type="search" name="q" defaultValue={f.q} placeholder="Search by name, phone or email" className="flex-1" />
        <button className="btn btn-secondary">Search</button>
      </form>

      <div className="space-y-2">
        <nav aria-label="Who" className="flex flex-wrap gap-2" data-testid="people-role">
          {PEOPLE_ROLES.map((r) => <Link key={r.key} href={link({ role: r.key })} aria-current={f.role === r.key ? "page" : undefined} className={chip(f.role === r.key)}>{r.label}</Link>)}
        </nav>
        <nav aria-label="Status" className="flex flex-wrap gap-2" data-testid="people-status">
          {PEOPLE_STATUSES.map((s) => <Link key={s.key} href={link({ status: s.key })} aria-current={f.status === s.key ? "page" : undefined} className={chip(f.status === s.key)}>{s.label}</Link>)}
        </nav>
      </div>

      <p className="text-sm text-muted" data-testid="people-count">{total === 0 ? "Nobody matches." : `${total.toLocaleString("en-US")} ${total === 1 ? "person" : "people"}${pages > 1 ? `, page ${page} of ${pages}` : ""}`}</p>

      <ul className="space-y-2">
        {people.map((u) => {
          const status = u.banned ? "BANNED" : u.verificationStatus;
          const bookings = u._count.bookingsAsCustomer + u._count.bookingsAsCompanion;
          return (
            <li key={u.id}>
              <Link href={`/admin/people/${u.id}`} className="card flex items-center gap-3 !p-3 hover:border-ink-2" data-testid="person-row">
                <Avatar name={u.name} hue={u.profile?.avatarHue ?? 200} size={48} src={u.photo ? `/api/photos/${u.id}?v=${u.photo.slice(0, 8)}` : null} />
                <span className="min-w-0 flex-1">
                  <strong className="block truncate">{u.name}</strong>
                  <span className="block truncate text-sm text-muted">
                    {u.role === "COMPANION" ? "Local friend" : "Customer"} · {u.phone ?? u.email} · joined {formatAddis(u.createdAt)}
                  </span>
                  <span className="block text-sm text-muted">
                    {bookings} booking{bookings === 1 ? "" : "s"}{u.strikes ? ` · ${u.strikes} strike${u.strikes === 1 ? "" : "s"}` : ""}{u.pendingPhoto ? " · new photo to check" : ""}{u.role === "COMPANION" && !u.profile ? " · profile not started" : ""}{u.role === "COMPANION" && u.profile && !u.profile.available ? " · hidden from search" : ""}
                  </span>
                </span>
                <span className={`pill shrink-0 ${STATUS_STYLE[status] ?? "bg-soft"}`} data-testid="person-status">{STATUS_LABEL[status] ?? status}</span>
              </Link>
            </li>
          );
        })}
      </ul>

      {pages > 1 && (
        <nav aria-label="Pages" className="flex justify-between">
          {page > 1 ? <Link href={link({ page: page - 1 })} className="btn btn-ghost !min-h-0 !py-2">Newer</Link> : <span />}
          {page < pages ? <Link href={link({ page: page + 1 })} className="btn btn-ghost !min-h-0 !py-2">Older</Link> : <span />}
        </nav>
      )}
    </div>
  );
}
