import type { CapacitorConfig } from "@capacitor/cli";

// Android uses its native MainActivity and the JSON API under /api/native.
// Capacitor remains for the iOS client until its full native implementation is built.
// Keep its server URL on the production backend; Next.js is server-rendered and not exportable.
const config: CapacitorConfig = {
  appId: "app.wedaj",
  appName: "Wedaj",
  webDir: "native/www",
  server: {
    url: "https://wedaj.vercel.app",
    androidScheme: "https",
    iosScheme: "https",
    cleartext: false,
  },
  backgroundColor: "#f2f2f7",
  ios: { backgroundColor: "#f2f2f7", contentInset: "always", limitsNavigationsToAppBoundDomains: false },
  android: { backgroundColor: "#f2f2f7" },
  plugins: {
    SplashScreen: {
      launchShowDuration: 900,
      backgroundColor: "#00713e",
      showSpinner: false,
      androidScaleType: "CENTER_CROP",
      splashImmersive: false,
    },
  },
};

export default config;
