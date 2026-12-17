"use client";

import { useEffect, useState } from "react";

export function MeetingTimer({ startedAt, endsAt, labels }: { startedAt: string; endsAt: string; labels: { title: string; elapsed: string; remaining: string; timeUp: string } }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const update = () => setNow(Date.now());
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const startMs = new Date(startedAt).getTime();
  const endMs = new Date(endsAt).getTime();
  const secondsLeft = now == null ? null : Math.max(0, Math.ceil((endMs - now) / 1000));
  const secondsTogether = now == null ? null : Math.max(0, Math.min(Math.floor((now - startMs) / 1000), Math.floor((endMs - startMs) / 1000)));
  const clock = (seconds: number | null) => seconds == null
    ? "--:--:--"
    : `${String(Math.floor(seconds / 3600)).padStart(2, "0")}:${String(Math.floor((seconds % 3600) / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

  return (
    <section className="rounded-2xl border border-brand/20 bg-brand-soft p-4" data-testid="meeting-timer">
      <p className="text-sm font-semibold text-brand-dark">{labels.title}</p>
      <div className="mt-2 grid grid-cols-2 gap-3">
        <div>
          <p className="text-xs text-ink/75">{labels.elapsed}</p>
          <p className="font-mono text-2xl font-bold tabular-nums text-ink" data-testid="meeting-elapsed">{clock(secondsTogether)}</p>
        </div>
        <div>
          <p className="text-xs text-ink/75">{labels.remaining}</p>
          <p className="font-mono text-2xl font-bold tabular-nums text-ink" data-testid="meeting-countdown">{clock(secondsLeft)}</p>
        </div>
      </div>
      {secondsLeft === 0 && <p className="mt-1 text-sm font-semibold text-ink" role="status">{labels.timeUp}</p>}
    </section>
  );
}
