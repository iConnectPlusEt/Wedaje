"use client";

import { Capacitor } from "@capacitor/core";

export type DeviceCoordinates = { latitude: number; longitude: number };

/** Gets one location fix after the user taps a location feature. Nearby search never uploads it. */
export async function currentDeviceLocation(): Promise<DeviceCoordinates> {
  if (Capacitor.isNativePlatform()) {
    const { Geolocation } = await import("@capacitor/geolocation");
    let permission = await Geolocation.checkPermissions();
    if (permission.coarseLocation !== "granted" && permission.location !== "granted") {
      permission = await Geolocation.requestPermissions({ permissions: ["coarseLocation"] });
    }
    if (permission.coarseLocation !== "granted" && permission.location !== "granted") {
      throw new Error("Location permission was not granted.");
    }
    const position = await Geolocation.getCurrentPosition({ enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 });
    return { latitude: position.coords.latitude, longitude: position.coords.longitude };
  }

  if (!navigator.geolocation) throw new Error("Location is unavailable.");
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ latitude: coords.latitude, longitude: coords.longitude }),
      reject,
      { enableHighAccuracy: false, maximumAge: 300_000, timeout: 10_000 },
    );
  });
}
