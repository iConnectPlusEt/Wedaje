"use client";

// Offers "Add Wedaj to your home screen". Android/Chrome: a real Install button. iPhone: how to do it in Safari.
// Hidden once installed, or for 14 days after "Not now".
import { useEffect, useState } from "react";

type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
const KEY = "wedaj-install-dismissed";
const DAYS_14 = 14 * 86_400_000;

export function InstallApp({ labels }: { labels: { title: string; text: string; install: string; later: string; ios: string } }) {
  const [prompt, setPrompt] = useState<PromptEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    const installed = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone;
    let dismissed = false;
    try { dismissed = Date.now() - Number(localStorage.getItem(KEY) ?? 0) < DAYS_14; } catch { /* storage blocked */ }
    if (installed || dismissed) return;
    const onPrompt = (e: Event) => { e.preventDefault(); setPrompt(e as PromptEvent); setHidden(false); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent) && !/crios|fxios/i.test(navigator.userAgent);
    if (isIos) { setIos(true); setHidden(false); }
    const onOpen = () => setHidden(false);
    window.addEventListener("wedaj:install", onOpen);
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

  if (hidden || (!prompt && !ios)) return null;
  return (
    <div className="fixed inset-x-3 bottom-[72px] z-30 rounded-2xl border border-line bg-white p-3 shadow-lg sm:bottom-4 sm:left-auto sm:right-4 sm:w-80" role="dialog" aria-label={labels.title} data-testid="install-card">
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand text-xl font-extrabold text-white" aria-hidden="true">W</span>
        <div className="min-w-0 flex-1">
          <strong className="block">{labels.title}</strong>
          <p className="text-sm text-muted">{ios && !prompt ? labels.ios : labels.text}</p>
        </div>
      </div>
      <div className="mt-2 flex justify-end gap-2">
        <button type="button" className="btn btn-ghost !min-h-10" onClick={later} data-testid="install-later">{labels.later}</button>
        {prompt && <button type="button" className="btn btn-primary !min-h-10" onClick={() => void install()} data-testid="install-button">{labels.install}</button>}
      </div>
    </div>
  );
}

/** A button elsewhere (the Profile tab) that opens the install card again. */
export function InstallAgain({ label }: { label: string }) {
  return (
    <button type="button" className="btn btn-ghost w-full" onClick={() => { try { localStorage.removeItem(KEY); } catch { /* ignore */ } window.dispatchEvent(new Event("wedaj:install")); }} data-testid="install-again">
      📲 {label}
    </button>
  );
}
