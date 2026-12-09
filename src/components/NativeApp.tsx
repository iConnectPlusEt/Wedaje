"use client";

// Mounted once in the root layout. Inside the installed app it wires up notification handling;
// on the web it renders nothing and does nothing.
import { useEffect } from "react";
import { initNativeNotifications } from "@/lib/native-client";

export function NativeApp() {
  useEffect(() => {
    void initNativeNotifications();
  }, []);
  return null;
}
