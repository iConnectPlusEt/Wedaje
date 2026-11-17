"use client";

import { useEffect, useState } from "react";

export function SosButton({ bookingId, label, note, sentText }: { bookingId: string; label: string; note: string; sentText: string }) {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setReady(true);
  }, []);

  async function send(lat?: number, lng?: number) {
    const res = await fetch(`/api/bookings/${bookingId}/sos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lat, lng }),
    });
    setState(res.ok ? "sent" : "error");
  }

  function press() {
    setState("sending");
    if (!navigator.geolocation) {
      void send();
      return;
    }
    // Send the alert even if location is slow or refused.
    navigator.geolocation.getCurrentPosition(
      (pos) => void send(pos.coords.latitude, pos.coords.longitude),
      () => void send(),
      { timeout: 4000, maximumAge: 30_000 },
    );
  }

  return (
    <div className="card border-danger/50">
      <button onClick={press} disabled={state === "sending" || !ready} className="btn btn-danger w-full text-xl" data-testid="sos-button">
        🆘 {label}
      </button>
      <p className="mt-2 text-sm muted">{note}</p>
      {state === "sent" && <p role="status" className="mt-2 font-bold text-danger" data-testid="sos-sent">{sentText}</p>}
      {state === "error" && <p role="alert" className="mt-2 text-danger">Couldn&apos;t send. Call the safety team now.</p>}
    </div>
  );
}
