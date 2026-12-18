"use client";

// SOS: hold for 2 seconds (so it isn't sent by accident in a pocket). It alerts the safety team with the location,
// turns on live location for the trusted contact, and shows big call buttons.
// "I need to leave" sends a quiet alert; the safety team calls with a reason to go. The other person sees nothing.
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";

const HOLD_MS = 2000;

export type SosLabels = {
  sos: string; hold: string; note: string; sent: string; callPolice: string; callWedaj: string; error: string;
  leave: string; leaveNote: string; leaveSent: string; confirm: string;
};

function where(): Promise<{ lat?: number; lng?: number }> {
  return new Promise((ok) => {
    if (!navigator.geolocation) return ok({});
    navigator.geolocation.getCurrentPosition((p) => ok({ lat: p.coords.latitude, lng: p.coords.longitude }), () => ok({}), { timeout: 4000, maximumAge: 30_000 });
  });
}

/** `endpoint` defaults to the booking's API; a guest's link uses its own (/api/guest/<token>). */
export function SosButton({ bookingId, wedajPhone, labels, endpoint }: { bookingId: string; wedajPhone: string; labels: SosLabels; endpoint?: string }) {
  const base = endpoint ?? `/api/bookings/${bookingId}`;
  const [state, setState] = useState<"idle" | "holding" | "sending" | "sent" | "error">("idle");
  const [leave, setLeave] = useState<"idle" | "sending" | "sent">("idle");
  const [progress, setProgress] = useState(0);
  const [armed, setArmed] = useState(false); // keyboard / screen-reader fallback: press twice
  const [ready, setReady] = useState(false);
  const timer = useRef<number | null>(null);
  const started = useRef(0);
  useEffect(() => setReady(true), []);

  async function send() {
    setState("sending");
    const loc = await where();
    const res = await fetch(`${base}/sos`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(loc) }).catch(() => null);
    setState(res?.ok ? "sent" : "error");
    if (res?.ok) window.dispatchEvent(new CustomEvent("wedaj:share-location", { detail: { trustedOnly: true } }));
  }

  function startHold(e: React.PointerEvent<HTMLButtonElement>) {
    if (state === "sending" || state === "sent") return;
    // Keep the press even if the page moves under the finger.
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* not supported */ }
    setState("holding");
    started.current = Date.now();
    const tick = () => {
      const p = Math.min(1, (Date.now() - started.current) / HOLD_MS);
      setProgress(p);
      if (p >= 1) { timer.current = null; void send(); return; }
      timer.current = requestAnimationFrame(tick);
    };
    timer.current = requestAnimationFrame(tick);
  }
  function cancelHold() {
    if (timer.current != null) cancelAnimationFrame(timer.current);
    timer.current = null;
    if (state === "holding") { setState("idle"); setProgress(0); }
  }
  function onKey(e: React.KeyboardEvent) {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    if (armed) void send(); else setArmed(true);
  }

  async function sendLeave() {
    setLeave("sending");
    const loc = await where();
    const res = await fetch(`${base}/leave`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(loc) }).catch(() => null);
    setLeave(res?.ok ? "sent" : "idle");
  }

  const tel = (n: string) => `tel:${n.replace(/[^\d+]/g, "")}`;
  return (
    <div className="card space-y-3 border-danger/50" data-testid="sos-card">
      {state === "sent" ? (
        <div className="space-y-2">
          <p role="status" className="font-bold text-danger" data-testid="sos-sent">{labels.sent}</p>
          <a href="tel:991" className="btn btn-danger w-full text-lg" data-testid="call-police"><Icon name="phone" />{labels.callPolice}</a>
          <a href={tel(wedajPhone)} className="btn btn-secondary w-full text-lg" data-testid="call-wedaj"><Icon name="phone" />{labels.callWedaj} {wedajPhone}</a>
        </div>
      ) : (
        <button
          type="button"
          disabled={!ready || state === "sending"}
          onPointerDown={startHold} onPointerUp={cancelHold} onPointerCancel={cancelHold}
          onContextMenu={(e) => e.preventDefault()} onKeyDown={onKey}
          className="btn btn-danger relative w-full select-none overflow-hidden text-xl [touch-action:none]"
          aria-label={`${labels.sos}. ${armed ? labels.confirm : labels.hold}`}
          data-testid="sos-button"
        >
          <span aria-hidden="true" className="absolute inset-0 origin-left bg-ink/25" style={{ transform: `scaleX(${progress})` }} />
          <span className="relative flex flex-col items-center leading-tight"><span>{labels.sos}</span><span className="text-sm font-medium">{state === "sending" ? "…" : armed ? labels.confirm : labels.hold}</span></span>
        </button>
      )}
      {state === "error" && <p role="alert" className="text-danger">{labels.error} <a className="underline" href="tel:991">991</a></p>}
      <p className="text-sm muted">{labels.note}</p>
      <div className="border-t border-line pt-3">
        {leave === "sent" ? (
          <p role="status" className="text-sm" data-testid="leave-sent">{labels.leaveSent}</p>
        ) : (
          <button type="button" className="btn btn-ghost w-full" onClick={() => void sendLeave()} disabled={leave === "sending"} data-testid="leave-button">{labels.leave}</button>
        )}
        <p className="mt-1 text-xs muted">{labels.leaveNote}</p>
      </div>
    </div>
  );
}
