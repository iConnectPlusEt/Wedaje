"use client";

// "Turn on phone notifications" (Web Push). On iPhone this only works once Wedaj is on the Home Screen (iOS 16.4+).
import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";

type State = "loading" | "unsupported" | "ios" | "blocked" | "off" | "on" | "busy";

function b64ToBytes(s: string): Uint8Array<ArrayBuffer> {
  const pad = "=".repeat((4 - (s.length % 4)) % 4);
  const raw = atob((s + pad).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export function PushToggle({ publicKey, labels }: {
  publicKey: string;
  labels: { on: string; turnOn: string; turnOff: string; ios: string; blocked: string; unsupported: string };
}) {
  const [state, setState] = useState<State>("loading");

  useEffect(() => {
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone;
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
      setState(ios && !standalone ? "ios" : "unsupported");
      return;
    }
    if (Notification.permission === "denied") return setState("blocked");
    navigator.serviceWorker.register("/sw.js")
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => setState(sub ? "on" : "off"))
      .catch(() => setState("off"));
  }, []);

  async function turnOn() {
    setState("busy");
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") return setState(permission === "denied" ? "blocked" : "off");
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(publicKey) }));
      const res = await fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(sub.toJSON()) });
      setState(res.ok ? "on" : "off");
    } catch {
      setState("off");
    }
  }

  async function turnOff() {
    setState("busy");
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      await fetch("/api/push", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub?.endpoint }) });
      await sub?.unsubscribe();
    } catch { /* ignore */ }
    setState("off");
  }

  if (state === "loading") return <div className="h-11" aria-hidden="true" />;
  if (state === "ios") return <p className="text-sm muted" data-testid="push-ios">{labels.ios}</p>;
  if (state === "unsupported") return <p className="text-sm muted" data-testid="push-unsupported">{labels.unsupported}</p>;
  if (state === "blocked") return <p className="text-sm muted" data-testid="push-blocked">{labels.blocked}</p>;
  if (state === "on") {
    return (
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium text-brand" data-testid="push-on"><Icon name="bell" className="mr-1.5 inline" />{labels.on}</span>
        <button type="button" onClick={turnOff} className="text-sm text-muted underline">{labels.turnOff}</button>
      </div>
    );
  }
  return (
    <button type="button" onClick={turnOn} disabled={state === "busy"} className="btn btn-secondary w-full" data-testid="push-on-button">
      <Icon name="bell" />{labels.turnOn}
    </button>
  );
}
