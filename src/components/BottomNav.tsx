"use client";

// Phone tab bar: Discover, Messages, Bookings, Safety, Profile. Messages and booking replies show separate badges.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookingBadge, useUnread } from "@/components/LiveUnread";

const TABS = [
  { href: "/", key: "discover", analytics: "nav_discover", match: (p: string) => p === "/" || p.startsWith("/companions") || p.startsWith("/experiences"), icon: <><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></> },
  { href: "/messages", key: "messages", analytics: "nav_messages", match: (p: string) => p.startsWith("/messages"), icon: <path d="M4 5h16v11H8l-4 4V5z" /> },
  { href: "/dashboard", key: "bookings", analytics: "nav_bookings", match: (p: string) => p.startsWith("/dashboard") || p.startsWith("/bookings"), icon: <><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M8 3v4M16 3v4M4 10h16" /></> },
  { href: "/safety", key: "safety", analytics: "nav_safety", match: (p: string) => p.startsWith("/safety"), icon: <path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6l8-3z" /> },
  { href: "/profile", key: "profile", analytics: "nav_profile", match: (p: string) => p.startsWith("/profile") || p.startsWith("/verify"), icon: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></> },
] as const;

export function BottomNav({ labels, unread = 0, bookingCount = 0 }: { labels: { discover: string; messages: string; bookings: string; safety: string; profile: string }; unread?: number; bookingCount?: number }) {
  const path = usePathname();
  const live = useUnread(unread);
  return (
    <nav aria-label="Tabs" className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden" data-testid="bottom-nav">
      <div className="mx-auto grid max-w-5xl grid-cols-5">
        {TABS.map((tab) => {
          const on = tab.match(path);
          return (
            <Link key={tab.key} href={tab.href} aria-current={on ? "page" : undefined} data-testid={`tab-${tab.key}`} data-analytics-event={tab.analytics}
              className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold ${on ? "text-brand" : "text-muted"}`}>
              <span className={`relative flex h-7 w-12 items-center justify-center rounded-full ${on ? "bg-brand-soft" : ""}`}>
                {tab.key === "messages" && live > 0 && (
                  <span className="absolute -right-0.5 -top-1 min-w-5 rounded-full bg-accent px-1 text-center text-[10px] font-bold leading-5 text-ink" data-testid="unread-badge">{live}</span>
                )}
                {tab.key === "bookings" && <BookingBadge initial={bookingCount} placement="tab" />}
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={on ? 2.4 : 2} aria-hidden="true">{tab.icon}</svg>
              </span>
              {labels[tab.key]}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
