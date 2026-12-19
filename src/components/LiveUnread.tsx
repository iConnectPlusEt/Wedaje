"use client";
// Keeps the unread badge live without reloading the page: asks every 15 seconds while the page is visible, and at
// once when the person comes back to it. A new message shows a short pop-up with the sender's name (never the text).
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { NOT_READY, shouldPopUp, unreadStore } from "@/lib/unread-store";

// Push notifications handle urgent alerts; this poll keeps badges and in-page
// notices in sync without waking a server function every few seconds.
const EVERY = 60_000;

export function useUnread(initial = 0): number {
  const s = useSyncExternalStore(unreadStore.subscribe, unreadStore.get, () => NOT_READY);
  return s.ready ? s.count : initial;
}

export function useBookingUnread(initial = 0): number {
  const s = useSyncExternalStore(unreadStore.subscribe, unreadStore.get, () => NOT_READY);
  return s.ready ? s.bookingCount : initial;
}

export function LiveUnread({ initial, initialBookingCount = 0, latestAt, labels }: { initial: number; initialBookingCount?: number; latestAt: string | null; labels: { newFrom: string; open: string; close: string; bookingNeedsReply: string; bookingOpen: string } }) {
  const path = usePathname();
  const pathRef = useRef(path);
  pathRef.current = path;
  const seen = useRef<string | null>(latestAt);
  const [pop, setPop] = useState<{ id: string; from: string } | null>(null);
  const seenBooking = useRef<string | null>(null);
  const bookingCheckReady = useRef(false);
  const [bookingPop, setBookingPop] = useState<{ id: string; from: string } | null>(null);

  // Keep the last live count while navigating; only seed the store before its first server response.
  useEffect(() => {
    if (!unreadStore.get().ready) unreadStore.set({ count: initial, bookingCount: initialBookingCount, latest: unreadStore.get().latest });
  }, [initial, initialBookingCount]);

  useEffect(() => {
    let stopped = false;
    let busy = false;
    let lastCheckedAt = 0;
    const baseTitle = document.title.replace(/^\(\d+\) /, "");
    async function check() {
      if (busy || stopped || document.visibilityState !== "visible" || Date.now() - lastCheckedAt < 8_000) return;
      busy = true;
      lastCheckedAt = Date.now();
      try {
        const r = await fetch("/api/unread", { cache: "no-store" });
        if (!r.ok) return;
        const data = (await r.json()) as { count: number; bookingCount?: number; latestBooking?: { id: string; from: string } | null; latest: { id: string; from: string; at: string } | null };
        if (stopped) return;
        if (shouldPopUp(seen.current, data.latest, pathRef.current) && data.latest) setPop({ id: data.latest.id, from: data.latest.from });
        if (data.latest) seen.current = data.latest.at;
        const latestBooking = data.latestBooking ?? null;
        if (bookingCheckReady.current && latestBooking && latestBooking.id !== seenBooking.current && pathRef.current !== `/bookings/${latestBooking.id}`) {
          setBookingPop(latestBooking);
        }
        seenBooking.current = latestBooking?.id ?? null;
        bookingCheckReady.current = true;
        unreadStore.set(data);
        const t = document.title.replace(/^\(\d+\) /, "") || baseTitle;
        document.title = data.count ? `(${data.count}) ${t}` : t;
        // The installed app's icon shows the count too, where the phone supports it.
        const nav = navigator as Navigator & { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
        if (data.count) nav.setAppBadge?.(data.count).catch(() => {});
        else nav.clearAppBadge?.().catch(() => {});
      } catch {
        // Offline for a moment: try again next time.
      } finally {
        busy = false;
      }
    }
    void check();
    const timer = setInterval(check, EVERY);
    const onShow = () => document.visibilityState === "visible" && check();
    document.addEventListener("visibilitychange", onShow);
    window.addEventListener("focus", onShow);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onShow);
      window.removeEventListener("focus", onShow);
    };
  }, []);

  // Reading a chat clears its pop-up; a pop-up closes by itself after 8 seconds.
  useEffect(() => {
    if (pop && path === `/messages/${pop.id}`) setPop(null);
  }, [path, pop]);
  useEffect(() => {
    if (!pop) return;
    const t = setTimeout(() => setPop(null), 8000);
    return () => clearTimeout(t);
  }, [pop]);
  useEffect(() => {
    if (bookingPop && path === `/bookings/${bookingPop.id}`) setBookingPop(null);
  }, [path, bookingPop]);
  useEffect(() => {
    if (!bookingPop) return;
    const t = setTimeout(() => setBookingPop(null), 10_000);
    return () => clearTimeout(t);
  }, [bookingPop]);

  if (!pop && !bookingPop) return null;
  return (
    <>
      {pop && <div role="status" aria-live="polite" data-testid="message-popup"
        className="fixed inset-x-3 top-3 z-50 mx-auto flex max-w-md items-center gap-3 rounded-[var(--radius-stock)] border border-line bg-card p-3 shadow-lg sm:top-20">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand" aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><path d="M4 5h16v11H8l-4 4V5z" /></svg>
        </span>
        <p className="min-w-0 flex-1 truncate text-sm font-semibold">{labels.newFrom.replace("{name}", pop.from)}</p>
        <Link href={`/messages/${pop.id}`} onClick={() => setPop(null)} className="btn btn-primary !min-h-0 !px-4 !py-2 text-sm">{labels.open}</Link>
        <button type="button" onClick={() => setPop(null)} aria-label={labels.close} className="flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-soft">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>}
      {bookingPop && <div role="status" aria-live="polite" data-testid="booking-notification"
        className="fixed inset-x-3 top-3 z-50 mx-auto flex max-w-md items-center gap-3 rounded-[var(--radius-stock)] border-2 border-brand bg-card p-3 shadow-lg sm:top-20">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M8 3v4M16 3v4M4 10h16" /></svg>
        </span>
        <p className="min-w-0 flex-1 text-sm font-semibold">{labels.bookingNeedsReply.replace("{name}", bookingPop.from)}</p>
        <Link href={`/bookings/${bookingPop.id}`} onClick={() => setBookingPop(null)} className="btn btn-primary !min-h-0 !px-4 !py-2 text-sm">{labels.bookingOpen}</Link>
        <button type="button" onClick={() => setBookingPop(null)} aria-label={labels.close} className="flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-soft">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>}
    </>
  );
}

/** The small count next to "Messages" in the top bar (wide screens). */
export function UnreadBadge() {
  const n = useUnread(0);
  if (!n) return null;
  return <span className="ml-1 inline-block min-w-5 rounded-full bg-accent px-1 text-center text-[11px] font-bold leading-5 text-ink" data-testid="unread-badge-top">{n}</span>;
}

/** A pending booking response count for the desktop Dashboard link. */
export function BookingBadge({ initial = 0, placement = "inline" }: { initial?: number; placement?: "inline" | "tab" }) {
  const n = useBookingUnread(initial);
  if (!n) return null;
  const position = placement === "tab" ? "absolute -right-0.5 -top-1" : "ml-1";
  return <span className={`${position} inline-flex min-w-5 items-center justify-center rounded-full bg-accent px-1 text-center text-[11px] font-bold leading-5 text-ink`} aria-label={`${n} booking${n === 1 ? "" : "s"} need your response`} data-testid="booking-unread-badge">{n}</span>;
}
