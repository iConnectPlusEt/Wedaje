"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { audit, requireUser } from "@/lib/auth";
import { makeVenueCode } from "@/lib/admin-setup";
import { AREAS, MAX_PLACES_PER_DAY, isPlaceKind } from "@/lib/constants";
import { distanceMeters, inAddis, validLatLng } from "@/lib/geo";
import { coordinatesFromMapsLink } from "@/lib/maps-link";
import { backWith, safeNext, str } from "./helpers";

/** Any ID-verified member can add a public meeting place on the map. It can be booked straight away; the safety team can unlist it. */
export async function createPlaceAction(form: FormData) {
  const next = safeNext(str(form, "next"), "/companions");
  const back = `/places/new?next=${encodeURIComponent(next)}`;
  const user = await requireUser(back);
  if (user.verificationStatus !== "APPROVED") return backWith(back, "error", "Verify your ID before adding places.");
  const name = str(form, "name").slice(0, 80);
  const kind = str(form, "kind");
  const area = str(form, "area");
  const landmark = str(form, "landmark").slice(0, 160);
  if (name.length < 2) return backWith(back, "error", "Enter the place's name.");
  if (!isPlaceKind(kind)) return backWith(back, "error", "Choose what kind of public place it is.");
  if (!(AREAS as readonly string[]).includes(area)) return backWith(back, "error", "Choose the area.");
  if (form.get("public") !== "on") return backWith(back, "error", "Confirm it is a public place open to everyone.");

  let point = validLatLng(str(form, "lat"), str(form, "lng"));
  const link = str(form, "mapsLink");
  if (!point && link) point = await coordinatesFromMapsLink(link);
  if (!point) return backWith(back, "error", "Tap the map to mark the place, or paste its Google Maps link.");
  if (!inAddis(point)) return backWith(back, "error", "During the pilot, places must be in Addis Ababa.");

  const today = new Date(Date.now() - 24 * 3600_000);
  if ((await db.venue.count({ where: { createdById: user.id, createdAt: { gte: today } } })) >= MAX_PLACES_PER_DAY) {
    return backWith(back, "error", `You can add up to ${MAX_PLACES_PER_DAY} places a day.`);
  }

  // Reuse a listed place with the same name within 60 m instead of making a duplicate.
  const nearby = await db.venue.findMany({
    where: { safeVenue: true, lat: { gte: point.lat - 0.001, lte: point.lat + 0.001 }, lng: { gte: point.lng - 0.001, lte: point.lng + 0.001 } },
  });
  const same = nearby.find((v) => v.lat != null && v.lng != null && distanceMeters(point!, { lat: v.lat, lng: v.lng }) < 60 && v.name.toLowerCase() === name.toLowerCase());
  let venueId = same?.id;
  if (!venueId) {
    for (let attempt = 0; attempt < 5 && !venueId; attempt++) {
      try {
        const v = await db.venue.create({
          data: {
            name, area, kind, address: landmark || area, lat: point.lat, lng: point.lng,
            partner: false, staffBriefed: false, checked: false, safeVenue: true, createdById: user.id, checkinCode: makeVenueCode(),
          },
        });
        venueId = v.id;
      } catch (e) {
        if (attempt === 4) throw e; // check-in code collision: try another
      }
    }
    await audit(user.id, "place.create", venueId!);
  }
  const sep = next.includes("?") ? "&" : "?";
  redirect(`${next}${sep}venue=${venueId}`);
}
