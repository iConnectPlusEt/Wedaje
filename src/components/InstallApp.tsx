"use client";

// Offers "Add Wedaj to your home screen". Android/Chrome: a real Install button. iPhone: how to do it in Safari.
// Shown when the browser offers installation or when someone asks from the profile screen.
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { LogoMark } from "@/components/Logo";
import { Icon } from "@/components/Icon";
import { trackProductEvent } from "@/components/ProductTelemetry";

type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

export function InstallApp({ labels }: { labels: { title: string; text: string; install: string; later: string; ios: string; android: string } }) {
  const [prompt, setPrompt] = useState<PromptEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [android, setAndroid] = useState(false);
  const [hidden, setHidden] = useState(true);
  const path = usePathname();

  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    const installed = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone;
    if (installed) return;
    const onOpen = () => setHidden(false);
    window.addEventListener("wedaj:install", onOpen);
    const onPrompt = (e: Event) => { e.preventDefault(); setPrompt(e as PromptEvent); setHidden(false); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const isAndroid = /android/i.test(navigator.userAgent);
    setIos(isIos);
    setAndroid(isAndroid);
    return () => { window.removeEventListener("beforeinstallprompt", onPrompt); window.removeEventListener("wedaj:install", onOpen); };
  }, []);

  function later() {
    setHidden(true);
  }
  async function install() {
    if (!prompt) return;
    await prompt.prompt();
    const choice = await prompt.userChoice.catch(() => null);
    if (choice?.outcome === "accepted") trackProductEvent("install_accept", "install_app");
    setPrompt(null);
    setHidden(true);
  }

  // Keep the install card on the home and profile screens only.
  if (hidden || (!prompt && !ios && !android) || (path !== "/" && path !== "/profile")) return null;
  return (
    <div className="fixed inset-x-3 bottom-[72px] z-30 flex items-center gap-3 rounded-2xl bg-white/95 p-2.5 shadow-lg ring-1 ring-black/5 backdrop-blur sm:bottom-4 sm:left-auto sm:right-4 sm:w-96" role="region" aria-label={labels.title} data-testid="install-card">
      <LogoMark size={36} className="shrink-0" />
      <p className="min-w-0 flex-1 text-sm leading-tight"><strong className="block">{labels.title}</strong><span className="text-muted">{ios && !prompt ? labels.ios : android && !prompt ? labels.android : labels.text}</span></p>
      {prompt && <button type="button" className="rounded-full bg-brand px-3 py-1.5 text-sm font-semibold text-white" onClick={() => void install()} data-testid="install-button" data-analytics-event="install_app">{labels.install}</button>}
      <button type="button" className="px-1 text-xl leading-none text-muted" onClick={later} aria-label={labels.later} data-testid="install-later" data-analytics-event="install_dismiss">×</button>
    </div>
  );
}

/** A button elsewhere (the Profile tab) that opens the install card again. */
export function InstallAgain({ label, className = "btn btn-ghost w-full" }: { label: string; className?: string }) {
  return (
    <button type="button" className={className} onClick={() => window.dispatchEvent(new Event("wedaj:install"))} data-testid="install-again" data-analytics-event="profile_install_app">
      <Icon name="download" />{label}
    </button>
  );
}
