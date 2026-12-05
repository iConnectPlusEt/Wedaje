"use client";
// Keeps the unread badge live without reloading the page: asks every 15 seconds while the page is visible, and at
// once when the person comes back to it. A new message shows a short pop-up with the sender's name (never the text).
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { NOT_READY, shouldPopUp, unreadStore } from "@/lib/unread-store";

const EVERY = 15_000;

export function useUnread(initial = 0): number {
  const s = useSyncExternalStore(unreadStore.subscribe, unreadStore.get, () => NOT_READY);
  return s.ready ? s.count : initial;
}

export function LiveUnread({ initial, latestAt, labels }: { initial: number; latestAt: string | null; labels: { newFrom: string; open: string; close: string } }) {
  const path = usePathname();
  const pathRef = useRef(path);
  pathRef.current = path;
  const seen = useRef<string | null>(latestAt);
  const [pop, setPop] = useState<{ id: string; from: string } | null>(null);

  // A new page render (after navigating) carries a fresh count from the server.
  useEffect(() => {
    unreadStore.set({ count: initial, latest: unreadStore.get().latest });
  }, [initial]);

  useEffect(() => {
    let stopped = false;
    let busy = false;
    const baseTitle = document.title.replace(/^\(\d+\) /, "");
    async function check() {
      if (busy || stopped || document.visibilityState !== "visible") return;
      busy = true;
      try {
        const r = await fetch("/api/unread", { cache: "no-store" });
        if (!r.ok) return;
        const data = (await r.json()) as { count: number; latest: { id: string; from: string; at: string } | null };
        if (stopped) return;
        if (shouldPopUp(seen.current, data.latest, pathRef.current) && data.latest) setPop({ id: data.latest.id, from: data.latest.from });
        if (data.latest) seen.current = data.latest.at;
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

  if (!pop) return null;
  return (
    <div role="status" aria-live="polite" data-testid="message-popup"
      className="fixed inset-x-3 top-3 z-50 mx-auto flex max-w-md items-center gap-3 rounded-[var(--radius-stock)] border border-line bg-card p-3 shadow-lg sm:top-20">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand" aria-hidden="true">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><path d="M4 5h16v11H8l-4 4V5z" /></svg>
      </span>
      <p className="min-w-0 flex-1 truncate text-sm font-semibold">{labels.newFrom.replace("{name}", pop.from)}</p>
      <Link href={`/messages/${pop.id}`} onClick={() => setPop(null)} className="btn btn-primary !min-h-0 !px-4 !py-2 text-sm">{labels.open}</Link>
      <button type="button" onClick={() => setPop(null)} aria-label={labels.close} className="flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-soft">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
    </div>
  );
}

/** The small count next to "Messages" in the top bar (wide screens). */
export function UnreadBadge() {
  const n = useUnread(0);
  if (!n) return null;
  return <span className="ml-1 inline-block min-w-5 rounded-full bg-accent px-1 text-center text-[11px] font-bold leading-5 text-ink" data-testid="unread-badge-top">{n}</span>;
}
