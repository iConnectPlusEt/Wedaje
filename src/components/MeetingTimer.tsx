"use client";

import { useEffect, useState } from "react";

export function MeetingTimer({ endsAt, labels }: { endsAt: string; labels: { title: string; remaining: string; timeUp: string } }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const update = () => setNow(Date.now());
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const seconds = now == null ? null : Math.max(0, Math.ceil((new Date(endsAt).getTime() - now) / 1000));
  const display = seconds == null ? "--:--:--" : `${String(Math.floor(seconds / 3600)).padStart(2, "0")}:${String(Math.floor((seconds % 3600) / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

  return (
    <section className="rounded-2xl border border-brand/20 bg-brand-soft p-4" data-testid="meeting-timer">
      <p className="text-sm font-semibold text-brand-dark">{labels.title}</p>
      <p className="mt-1 font-mono text-3xl font-bold tabular-nums text-ink" data-testid="meeting-countdown">{display}</p>
      <p className="text-sm text-ink/75" role={seconds === 0 ? "status" : undefined}>{seconds === 0 ? labels.timeUp : labels.remaining}</p>
    </section>
  );
}
