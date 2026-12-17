"use client";

// Pick a meeting place on a map (OpenStreetMap tiles, no API key). Writes the chosen point into hidden
// lat/lng inputs of the surrounding form. Also shows existing places so people reuse them instead of adding duplicates.
import { useEffect, useRef, useState } from "react";
import type { Map as LeafletMap, CircleMarker } from "leaflet";
import "leaflet/dist/leaflet.css";
import { ADDIS, googleMapsLink, parseGoogleMapsUrl } from "@/lib/geo";

type Place = { id: string; name: string; lat: number; lng: number; partner: boolean };

export function MapPicker({ places = [], initial, labels, onPick, onMapLinkChange }: {
  places?: Place[];
  initial?: { lat: number; lng: number } | null;
  onPick?: (point: { lat: number; lng: number }) => void;
  onMapLinkChange?: (link: string) => void;
  labels: { search: string; searchButton: string; noResults: string; tapHint: string; picked: string; googleLink: string; useLink: string; badLink: string; myLocation: string };
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const marker = useRef<CircleMarker | null>(null);
  const [point, setPoint] = useState<{ lat: number; lng: number } | null>(initial ?? null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<{ name: string; lat: number; lng: number }[] | null>(null);
  const [link, setLink] = useState("");
  const [linkError, setLinkError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !box.current || map.current) return;
      const m = L.map(box.current, { center: [initial?.lat ?? ADDIS.lat, initial?.lng ?? ADDIS.lng], zoom: initial ? 16 : 13 });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(m);
      for (const p of places) {
        L.circleMarker([p.lat, p.lng], { radius: 7, color: p.partner ? "#0f6b5c" : "#c2410c", weight: 2, fillOpacity: 0.7 })
          .addTo(m)
          .bindTooltip(p.name);
      }
      m.on("click", (e: { latlng: { lat: number; lng: number } }) => setPoint({ lat: e.latlng.lat, lng: e.latlng.lng }));
      map.current = m;
      if (initial) setPoint(initial);
    })();
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
      marker.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- create the map once
  }, []);

  useEffect(() => {
    (async () => {
      if (!point || !map.current) return;
      const L = (await import("leaflet")).default;
      if (marker.current) marker.current.setLatLng([point.lat, point.lng]);
      else marker.current = L.circleMarker([point.lat, point.lng], { radius: 11, color: "#b3261e", weight: 3, fillOpacity: 0.5 }).addTo(map.current);
    })();
  }, [point]);

  const fly = (p: { lat: number; lng: number }) => {
    setPoint(p);
    map.current?.setView([p.lat, p.lng], 17);
    const mapLink = googleMapsLink(p);
    setLink(mapLink);
    onPick?.(p);
    onMapLinkChange?.(mapLink);
  };

  async function search() {
    if (!query.trim()) return;
    // OpenStreetMap's free search, limited to Addis Ababa. One request per button press (their usage policy).
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=5&bounded=1&viewbox=38.60,9.15,38.95,8.80&q=${encodeURIComponent(query)}`;
    try {
      const rows = (await (await fetch(url, { headers: { Accept: "application/json" } })).json()) as { display_name: string; lat: string; lon: string }[];
      setResults(rows.map((r) => ({ name: r.display_name.split(",").slice(0, 3).join(","), lat: Number(r.lat), lng: Number(r.lon) })));
    } catch {
      setResults([]);
    }
  }

  function useLink() {
    const p = parseGoogleMapsUrl(link);
    if (p) {
      setLinkError("");
      fly(p);
    } else if (/maps\.app\.goo\.gl|goo\.gl\/maps/.test(link)) {
      setLinkError(""); // short links are opened on the server when you save
    } else {
      setLinkError(labels.badLink);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <input value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void search(); } }} placeholder={labels.search} aria-label={labels.search} className="flex-1" />
        <button type="button" className="btn btn-secondary !min-h-0 !py-2" onClick={() => void search()} data-analytics-event="booking_map_search">{labels.searchButton}</button>
      </div>
      {results && (
        <ul className="card space-y-1 text-sm" data-testid="map-results">
          {results.length === 0 && <li className="muted">{labels.noResults}</li>}
          {results.map((r, i) => (
            <li key={i}><button type="button" className="text-left underline" onClick={() => { fly(r); setResults(null); }} data-analytics-event="booking_map_result">{r.name}</button></li>
          ))}
        </ul>
      )}
      <div ref={box} className="h-72 w-full overflow-hidden rounded-xl border border-line" data-testid="map" />
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="muted">{labels.tapHint}</span>
        <button
          type="button"
          className="underline"
          onClick={() => navigator.geolocation?.getCurrentPosition((pos) => fly({ lat: pos.coords.latitude, lng: pos.coords.longitude }))}
          data-analytics-event="booking_map_my_location"
        >
          {labels.myLocation}
        </button>
      </div>
      {point && <p className="text-sm font-semibold text-brand" data-testid="map-picked">✓ {labels.picked} ({point.lat.toFixed(5)}, {point.lng.toFixed(5)})</p>}
      <input type="hidden" name="lat" value={point ? String(point.lat) : ""} />
      <input type="hidden" name="lng" value={point ? String(point.lng) : ""} />
      <div className="space-y-1">
        <label className="label" htmlFor="mapsLink">{labels.googleLink}</label>
        <div className="flex gap-2">
          <input id="mapsLink" name="mapsLink" value={link} onChange={(e) => { setLink(e.target.value); onMapLinkChange?.(e.target.value); }} placeholder="https://maps.app.goo.gl/…" className="flex-1" />
          <button type="button" className="btn btn-ghost !min-h-0 !py-2" onClick={useLink} data-analytics-event="booking_map_use_link">{labels.useLink}</button>
        </div>
        {linkError && <p className="text-sm text-danger">{linkError}</p>}
      </div>
    </div>
  );
}
