"use client";

// "Share my live location during this meeting": off until the person turns it on. While on, the phone sends its
// location about once a minute, only while this page is open, and stops by itself when the meeting ends.
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";

export type LiveLabels = { title: string; text: string; on: string; off: string; sharing: string; lastSent: string; denied: string; ended: string; otherTitle: string; waitingOther: string; otherUpdated: string; otherMap: string };

export function LiveLocation({ bookingId, otherName, endsAt, startOn = false, labels }: { bookingId: string; otherName: string; endsAt: string; startOn?: boolean; labels: LiveLabels }) {
  const [on, setOn] = useState(startOn);
  const [last, setLast] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [otherPoint, setOtherPoint] = useState<{ lat: number; lng: number; accuracy: number | null; at: string } | null>(null);
  const watch = useRef<number | null>(null);
  const lastSent = useRef(0);
  const shareWithParticipant = useRef(true);
  const wake = useRef<{ release: () => Promise<void> } | null>(null);

  useEffect(() => {
    let mounted = true;
    let busy = false;
    const refresh = async () => {
      if (busy || document.visibilityState !== "visible") return;
      busy = true;
      try {
      const response = await fetch(`/api/bookings/${bookingId}/location`, { cache: "no-store" }).catch(() => null);
      if (!response?.ok) return;
      const data = await response.json().catch(() => null) as { point?: { lat: number; lng: number; accuracy: number | null; at: string } | null } | null;
      if (!mounted || !data) return;
      const point = data.point ?? null;
      setOtherPoint(point && Date.now() - new Date(point.at).getTime() < 3 * 60_000 ? point : null);
      } finally {
        busy = false;
      }
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 60_000);
    const onVisible = () => { if (document.visibilityState === "visible") void refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => { mounted = false; window.clearInterval(timer); document.removeEventListener("visibilitychange", onVisible); window.removeEventListener("focus", onVisible); };
  }, [bookingId]);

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
        body: JSON.stringify({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy, shareWithParticipant: shareWithParticipant.current }),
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
    const start = (event: Event) => {
      // SOS may start location updates for the trusted contact, but never opts
      // someone into revealing their location to the other booking participant.
      shareWithParticipant.current = !(event instanceof CustomEvent && event.detail?.trustedOnly === true);
      lastSent.current = 0;
      setOn(true);
    };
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
        <button type="button" className="btn btn-secondary w-full" onClick={() => { shareWithParticipant.current = true; lastSent.current = 0; setOn(true); }} data-testid="live-start">{labels.on}</button>
      )}
      {problem && <p className="text-sm text-danger">{problem}</p>}
      <div className="rounded-xl bg-soft p-3 text-sm" data-testid="other-live-location" aria-live="polite">
        <p className="font-semibold">{labels.otherTitle.replace("{name}", otherName)}</p>
        {otherPoint ? (
          <p className="mt-1">
            {labels.otherUpdated} {new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Addis_Ababa", hour: "numeric", minute: "2-digit" }).format(new Date(otherPoint.at))}
            {otherPoint.accuracy ? ` · ±${Math.round(otherPoint.accuracy)} m` : ""} · <a className="font-semibold underline" href={`https://www.google.com/maps?q=${otherPoint.lat},${otherPoint.lng}`} target="_blank" rel="noreferrer">{labels.otherMap}</a>
          </p>
        ) : <p className="mt-1 muted">{labels.waitingOther}</p>}
      </div>
    </section>
  );
}
