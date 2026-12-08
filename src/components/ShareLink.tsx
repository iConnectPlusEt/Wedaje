"use client";
import { useState } from "react";

/** Share a link with the phone's share sheet, or copy it where there is none. */
export function ShareLink({ url, text, label, copied, testId }: { url: string; text: string; label: string; copied: string; testId?: string }) {
  const [done, setDone] = useState(false);
  async function go() {
    try {
      if (navigator.share) { await navigator.share({ text, url }); return; }
      await navigator.clipboard.writeText(url);
      setDone(true);
      setTimeout(() => setDone(false), 2500);
    } catch {
      // Cancelled, or no clipboard: the link is on screen to copy by hand.
    }
  }
  return (
    <button type="button" onClick={go} className="btn btn-secondary w-full" data-testid={testId}>
      {done ? copied : label}
    </button>
  );
}
