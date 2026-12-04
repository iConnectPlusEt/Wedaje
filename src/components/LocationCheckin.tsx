"use client";

// Check in at a public place with the phone's location (there is no counter code there).
import { useRef, useState } from "react";
import { Icon } from "@/components/Icon";

export function LocationCheckin({ action, bookingId, labels }: {
  action: (form: FormData) => void | Promise<void>;
  bookingId: string;
  labels: { button: string; locating: string; denied: string };
}) {
  const form = useRef<HTMLFormElement>(null);
  const lat = useRef<HTMLInputElement>(null);
  const lng = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<"idle" | "locating" | "denied">("idle");

  function locate() {
    if (!navigator.geolocation) return setState("denied");
    setState("locating");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        // Write straight into the form, then submit (no waiting for a re-render).
        if (lat.current) lat.current.value = String(pos.coords.latitude);
        if (lng.current) lng.current.value = String(pos.coords.longitude);
        form.current?.requestSubmit();
      },
      () => setState("denied"),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 },
    );
  }

  return (
    <form ref={form} action={action} className="space-y-2" data-testid="location-checkin">
      <input type="hidden" name="bookingId" value={bookingId} />
      <input ref={lat} type="hidden" name="lat" defaultValue="" />
      <input ref={lng} type="hidden" name="lng" defaultValue="" />
      <button type="button" className="btn btn-primary w-full" onClick={locate} disabled={state === "locating"}>
        <Icon name="pin" />{state === "locating" ? labels.locating : labels.button}
      </button>
      {state === "denied" && <p className="text-sm text-danger">{labels.denied}</p>}
    </form>
  );
}
