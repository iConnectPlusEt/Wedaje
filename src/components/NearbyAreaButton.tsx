"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type AreaCenter = { name: string; lat: number; lng: number };
type Labels = { find: string; finding: string; permission: string; unavailable: string; outside: string; selected: string; privacy: string };

function distanceKm(a: { lat: number; lng: number }, b: AreaCenter) {
  const rad = (n: number) => n * Math.PI / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

/** Location is read only after a tap, matched to an area on-device, and never submitted or stored. */
export function NearbyAreaButton({ hrefTemplate, labels, selectedArea }: { hrefTemplate: string; labels: Labels; selectedArea?: string }) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "locating" | "error" | "unavailable" | "outside">("idle");

  function findNearby() {
    if (!navigator.geolocation) {
      setState("unavailable");
      return;
    }
    setState("locating");
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      try {
        const response = await fetch("/api/nearby/areas", { cache: "force-cache" });
        if (!response.ok) throw new Error("areas unavailable");
        const areas = await response.json() as AreaCenter[];
        const origin = { lat: coords.latitude, lng: coords.longitude };
        const nearest = areas.map((area) => ({ area, distance: distanceKm(origin, area) })).sort((a, b) => a.distance - b.distance)[0];
        if (!nearest) {
          setState("unavailable");
          return;
        }
        // Wedaj's current service area is Addis Ababa; don't silently label another city as nearby.
        if (nearest.distance > 35) {
          setState("outside");
          return;
        }
        router.push(hrefTemplate.replace("__NEARBY_AREA__", encodeURIComponent(nearest.area.name)));
      } catch {
        setState("unavailable");
      }
    }, () => setState("error"), { enableHighAccuracy: false, maximumAge: 300_000, timeout: 10_000 });
  }

  const message = state === "error" ? labels.permission
    : state === "unavailable" ? labels.unavailable
      : state === "outside" ? labels.outside
        : selectedArea ? labels.selected.replace("{area}", selectedArea) : "";

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1" data-testid="nearby-area">
      <button type="button" onClick={findNearby} disabled={state === "locating"}
        className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-brand/30 bg-brand-soft px-3 py-2 text-sm font-semibold text-brand-dark hover:border-brand disabled:opacity-60"
        data-analytics-event="nearby_search">
        <span aria-hidden="true">⌖</span>{state === "locating" ? labels.finding : labels.find}
      </button>
      {message && <p className="text-xs text-muted" role={state === "idle" ? undefined : "status"} aria-live="polite">{message}</p>}
      {state === "locating" && <span className="sr-only" role="status" aria-live="polite">{labels.finding}</span>}
      {state === "idle" && !selectedArea && <p className="text-xs text-muted">{labels.privacy}</p>}
    </div>
  );
}
