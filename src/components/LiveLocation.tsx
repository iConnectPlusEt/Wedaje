"use client";

// "Share my live location during this meeting": off until the person turns it on. While on, the phone sends its
// location about once a minute, only while this page is open, and stops by itself when the meeting ends.
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";

export type LiveLabels = { title: string; text: string; on: string; off: string; sharing: string; lastSent: string; denied: string; ended: string };

export function LiveLocation({ bookingId, endsAt, startOn = false, labels }: { bookingId: string; endsAt: string; startOn?: boolean; labels: LiveLabels }) {
  const [on, setOn] = useState(startOn);
  const [last, setLast] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const watch = useRef<number | null>(null);
  const lastSent = useRef(0);
  const wake = useRef<{ release: () => Promise<void> } | null>(null);

  const stop = useCallback(async (tellServer = true) => {
    if (watch.current != null) navigator.geolocation.clearWatch(watch.current);
    watch.current = null;
    await wake.current?.release().catch(() => {});
    wake.current = null;
    setOn(false);
    if (tellServer) await fetch(`/api/bookings/${bookingId}/location`, { method: "DELETE" }).catch(() => {});
  }, [bookingId]);

  useEffect(() => {
    if (!on) return;
    if (!navigator.geolocation) { setProblem(labels.denied); setOn(false); return; }
    setProblem(null);
    const send = async (pos: GeolocationPosition) => {
      if (Date.now() > new Date(endsAt).getTime()) { setProblem(labels.ended); void stop(false); return; }
      if (Date.now() - lastSent.current < 55_000) return;
      lastSent.current = Date.now();
      const res = await fetch(`/api/bookings/${bookingId}/location`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy }),
      }).catch(() => null);
      if (res?.ok) setLast(new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Addis_Ababa", hour: "numeric", minute: "2-digit" }).format(new Date()));
      else if (res) { const d = await res.json().catch(() => ({})); setProblem(d.error ?? labels.ended); void stop(false); }
    };
    watch.current = navigator.geolocation.watchPosition(send, () => { setProblem(labels.denied); void stop(false); }, { enableHighAccuracy: true, maximumAge: 30_000, timeout: 20_000 });
    // Keep the screen awake where the phone allows it, so sharing doesn't pause.
    const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } };
    nav.wakeLock?.request("screen").then((l) => { wake.current = l; }).catch(() => {});
    const timer = setTimeout(() => { setProblem(labels.ended); void stop(false); }, Math.max(0, new Date(endsAt).getTime() - Date.now()));
    return () => { clearTimeout(timer); if (watch.current != null) navigator.geolocation.clearWatch(watch.current); watch.current = null; };
  }, [on, bookingId, endsAt, labels, stop]);

  // SOS turns sharing on from anywhere on the page.
  useEffect(() => {
    const start = () => { lastSent.current = 0; setOn(true); };
    window.addEventListener("wedaj:share-location", start);
    return () => window.removeEventListener("wedaj:share-location", start);
  }, []);

  return (
    <section className="card space-y-2" data-testid="live-location">
      <h2 className="flex items-center gap-2 text-lg font-bold"><Icon name="signal" />{labels.title}</h2>
      <p className="text-sm muted">{labels.text}</p>
      {on ? (
        <>
          <p className="font-semibold text-brand" role="status" data-testid="live-on">● {labels.sharing}{last ? ` · ${labels.lastSent} ${last}` : ""}</p>
          <button type="button" className="btn btn-ghost w-full" onClick={() => void stop()} data-testid="live-stop">{labels.off}</button>
        </>
      ) : (
        <button type="button" className="btn btn-secondary w-full" onClick={() => { lastSent.current = 0; setOn(true); }} data-testid="live-start">{labels.on}</button>
      )}
      {problem && <p className="text-sm text-danger">{problem}</p>}
    </section>
  );
}
