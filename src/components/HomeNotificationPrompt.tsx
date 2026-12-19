"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { PushToggle } from "@/components/PushToggle";

const DISMISSED_KEY = "wedaj.home-notification-prompt-dismissed";

export function HomeNotificationPrompt({ publicKey, labels }: {
  publicKey: string;
  labels: {
    title: string;
    text: string;
    dismiss: string;
    settings: string;
    on: string;
    turnOn: string;
    turnOff: string;
    ios: string;
    blocked: string;
    unsupported: string;
    hint: string;
  };
}) {
  const [visible, setVisible] = useState(false);
  const hide = useCallback(() => setVisible(false), []);

  useEffect(() => {
    try { setVisible(sessionStorage.getItem(DISMISSED_KEY) !== "1"); }
    catch { setVisible(true); }
  }, []);

  function dismiss() {
    try { sessionStorage.setItem(DISMISSED_KEY, "1"); } catch { /* session storage may be disabled */ }
    setVisible(false);
  }

  if (!visible) return null;
  return (
    <aside className="my-3 flex items-start gap-3 rounded-2xl border border-brand/15 bg-brand-soft p-3 sm:my-4 sm:p-4" aria-label={labels.title} data-testid="home-notification-prompt">
      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/70 text-brand" aria-hidden="true"><Icon name="bell" /></span>
      <div className="min-w-0 flex-1 space-y-1.5">
        <div>
          <h2 className="font-semibold text-brand-dark">{labels.title}</h2>
          <p className="text-sm text-ink-2">{labels.text}</p>
        </div>
        <PushToggle publicKey={publicKey} onEnabled={hide} labels={{ on: labels.on, turnOn: labels.turnOn, turnOff: labels.turnOff, ios: labels.ios, blocked: labels.blocked, unsupported: labels.unsupported, hint: labels.hint }} />
        <Link href="/profile#notifications" className="inline-block text-xs font-medium text-brand underline">{labels.settings}</Link>
      </div>
      <button type="button" onClick={dismiss} aria-label={labels.dismiss} className="-mr-1 -mt-1 rounded-lg px-2 py-1 text-lg leading-none text-muted hover:bg-white/60">×</button>
    </aside>
  );
}
