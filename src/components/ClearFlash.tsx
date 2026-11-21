"use client";

// Removes the one-time message cookie once it has been shown, so it doesn't reappear on the next page.
import { useEffect } from "react";

export function ClearFlash() {
  useEffect(() => { document.cookie = "wedaj_flash=; Max-Age=0; path=/"; }, []);
  return null;
}
