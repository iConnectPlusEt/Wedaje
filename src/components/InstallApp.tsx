"use client";

// Offers "Add Wedaj to your home screen". Android/Chrome: a real Install button. iPhone: how to do it in Safari.
// Hidden once installed, or for 14 days after "Not now".
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { LogoMark } from "@/components/Logo";
import { Icon } from "@/components/Icon";

type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
const KEY = "wedaj-install-dismissed";
const DAYS_14 = 14 * 86_400_000;

export function InstallApp({ labels }: { labels: { title: string; text: string; install: string; later: string; ios: string } }) {
  const [prompt, setPrompt] = useState<PromptEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [hidden, setHidden] = useState(true);
  const path = usePathname();

  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    const installed = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone;
    let dismissed = false;
    try { dismissed = Date.now() - Number(localStorage.getItem(KEY) ?? 0) < DAYS_14; } catch { /* storage blocked */ }
    // Not on the very first visit: let people look around first.
    let visits = 0;
    try { visits = Number(localStorage.getItem("wedaj-visits") ?? 0) + 1; localStorage.setItem("wedaj-visits", String(visits)); } catch { /* ignore */ }
    if (installed || dismissed) return;
    const onOpen = () => setHidden(false);
    window.addEventListener("wedaj:install", onOpen);
    if (visits < 2) return () => window.removeEventListener("wedaj:install", onOpen);
    const onPrompt = (e: Event) => { e.preventDefault(); setPrompt(e as PromptEvent); setHidden(false); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent) && !/crios|fxios/i.test(navigator.userAgent);
    if (isIos) { setIos(true); setHidden(false); }
    return () => { window.removeEventListener("beforeinstallprompt", onPrompt); window.removeEventListener("wedaj:install", onOpen); };
  }, []);

  function later() {
    try { localStorage.setItem(KEY, String(Date.now())); } catch { /* ignore */ }
    setHidden(true);
  }
  async function install() {
    if (!prompt) return;
    await prompt.prompt();
    await prompt.userChoice.catch(() => null);
    setPrompt(null);
    setHidden(true);
  }

  // Only on the home page, so it never covers a form or the booking buttons.
  if (hidden || (!prompt && !ios) || path !== "/") return null;
  return (
    <div className="fixed inset-x-3 bottom-[72px] z-30 flex items-center gap-3 rounded-2xl bg-white/95 p-2.5 shadow-lg ring-1 ring-black/5 backdrop-blur sm:bottom-4 sm:left-auto sm:right-4 sm:w-96" role="dialog" aria-label={labels.title} data-testid="install-card">
      <LogoMark size={36} className="shrink-0" />
      <p className="min-w-0 flex-1 text-sm leading-tight"><strong className="block">{labels.title}</strong><span className="text-muted">{ios && !prompt ? labels.ios : labels.text}</span></p>
      {prompt && <button type="button" className="rounded-full bg-ink px-3 py-1.5 text-sm font-semibold text-white" onClick={() => void install()} data-testid="install-button">{labels.install}</button>}
      <button type="button" className="px-1 text-xl leading-none text-muted" onClick={later} aria-label={labels.later} data-testid="install-later">×</button>
    </div>
  );
}

/** A button elsewhere (the Profile tab) that opens the install card again. */
export function InstallAgain({ label, className = "btn btn-ghost w-full" }: { label: string; className?: string }) {
  return (
    <button type="button" className={className} onClick={() => { try { localStorage.removeItem(KEY); } catch { /* ignore */ } window.dispatchEvent(new Event("wedaj:install")); }} data-testid="install-again">
      <Icon name="download" />{label}
    </button>
  );
}
