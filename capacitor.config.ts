import type { CapacitorConfig } from "@capacitor/cli";

// Wedaj ships to the App Store and Play Store as a native shell around the live web app.
// The app is server-rendered (bookings, chat, auth cookies, Prisma), so it cannot be exported
// to a static bundle — the shell loads the hosted site and layers native features on top.
// Point `server.url` at your own production deploy before you submit.
const config: CapacitorConfig = {
  appId: "app.wedaj",
  appName: "Wedaj",
  webDir: "native/www",
  server: {
    url: "https://wedaj.netlify.app",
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
