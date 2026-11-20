import Link from "next/link";

/** Phone tab bar: Discover, Experiences, Bookings, Safety. */
export function BottomNav({ labels }: { labels: { discover: string; experiences: string; bookings: string; safety: string } }) {
  const item = "flex flex-col items-center gap-0.5 py-2.5 text-xs font-semibold text-ink hover:text-brand";
  return (
    <nav aria-label="Tabs" className="fixed inset-x-0 bottom-0 z-20 border-t sm:hidden border-line bg-white" data-testid="bottom-nav">
      <div className="mx-auto grid max-w-5xl grid-cols-4">
        <Link href="/" className={item}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
          {labels.discover}
        </Link>
        <Link href="/experiences" className={item}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="4" y="4" width="7" height="7" rx="2" /><rect x="13" y="4" width="7" height="7" rx="2" /><rect x="4" y="13" width="7" height="7" rx="2" /><rect x="13" y="13" width="7" height="7" rx="2" /></svg>
          {labels.experiences}
        </Link>
        <Link href="/dashboard" className={item}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M8 3v4M16 3v4M4 10h16" /></svg>
          {labels.bookings}
        </Link>
        <Link href="/safety" className={item}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6l8-3z" /></svg>
          {labels.safety}
        </Link>
      </div>
    </nav>
  );
}
