# Wedaj on iOS and Android

Wedaj ships to the **App Store** and **Google Play** as a native app built with
[Capacitor](https://capacitorjs.com). The native app is a thin shell that loads the live
Wedaj web app (`https://wedaj.vercel.app`) and adds a native launch screen, icon, and
access to device APIs. One codebase, two stores — and because the shell loads the hosted
site, **most updates ship the moment you deploy the web app**; you only rebuild the native
app when you change the icon, splash, config, or native plugins.

> Why a shell and not a static export? Wedaj is server-rendered (bookings, chat, auth
> cookies, Prisma), so it can't be exported to static files bundled in the app. Loading the
> hosted site is the supported pattern for this kind of app.

- **App name:** Wedaj
- **Bundle / application ID:** `app.wedaj` (change in `capacitor.config.ts` and the native
  projects before submitting under your own developer account)
- **Live URL loaded by the app:** set in `capacitor.config.ts` → `server.url`

---

## One-time setup on your machine

```bash
npm install
```

- **Android:** install [Android Studio](https://developer.android.com/studio) (includes the
  SDK) and a JDK 17.
- **iOS:** you need a **Mac** with [Xcode](https://developer.apple.com/xcode/) and CocoaPods
  (`sudo gem install cocoapods`). iOS cannot be built on Windows or Linux.

The `android/` and `ios/` native projects are already committed. If you ever need to
recreate them: `npx cap add android` / `npx cap add ios`.

## App icon and splash screen

Generated from the Wedaj mark into every size both stores need:

```bash
npm run app:assets      # regenerate after changing the logo
```

The source is `scripts/make-app-logo.mjs` (draws the mark) → `assets/logo.png`, which
`@capacitor/assets` turns into the icon/splash sets under `android/` and `ios/`.

## Run on Android

```bash
npm run cap:sync        # copy config + web assets into the native projects
npm run cap:android     # opens the project in Android Studio
```

In Android Studio press **Run** to launch on an emulator or a USB device.

Build a Play Store bundle: **Build → Generate Signed App Bundle / APK → Android App
Bundle**, create/choose an upload key, and upload the resulting `.aab` to the
[Play Console](https://play.google.com/console). Headless equivalent:

```bash
cd android && ./gradlew bundleRelease   # outputs app/build/outputs/bundle/release/app-release.aab
```

## Run on iOS (Mac only)

```bash
npm run cap:sync
cd ios/App && pod install && cd ../..
npm run cap:ios         # opens the project in Xcode
```

In Xcode: select the **App** target → **Signing & Capabilities** → pick your Team (Apple
Developer account). Press **Run** for the simulator or a connected iPhone. To submit:
**Product → Archive → Distribute App → App Store Connect**.

## Updating the app

- **Content / features / design:** just deploy the web app. The native apps load the live
  site, so changes appear without a store release.
- **Icon, splash, app name, native plugins, or the `server.url`:** change them, run
  `npm run cap:sync`, rebuild, and ship a new store version.

## Push notifications (built in)

The installed app has native push wired up through Firebase Cloud Messaging (`@capacitor/push-notifications`).
It sits alongside the existing Telegram and Web Push channels — the server sends to whichever a person
turned on. Notifications are deliberately gentle: nothing is requested on launch, only the useful events are
sent (bookings, replies, messages, safety), there are no streaks or re-engagement nudges, and turning them
off is one tap in **Profile → Notifications**.

Code is already in place — it only needs a Firebase project and two credentials:

1. **Create a Firebase project** and add an **Android app** with package `app.wedaj`
   (and, for iOS, an iOS app with bundle id `app.wedaj` plus an APNs key under
   *Project settings → Cloud Messaging*).
2. **`google-services.json`** → put it in `android/app/`. (For iOS, `GoogleService-Info.plist`
   into `ios/App/App/`.) Both are git-ignored. The Android build applies the Google Services
   plugin automatically **only when the file is present**, so the app still builds without it.
3. **FCM sender key** → in Google Cloud *IAM & Admin → Service Accounts*, create a dedicated
   sender, grant only **Firebase Cloud Messaging API Admin**, then use its *Keys → Add key →
   Create new key → JSON* controls. Paste that JSON at **/admin/telegram → "App notifications"**.
   Wedaj stores it encrypted (no environment variable needed). Device tokens are collected
   before setup and start receiving notifications once the key is added.

`POST_NOTIFICATIONS` (Android 13+) is already declared; the app requests it only when the person
turns notifications on. The app asks for approximate location only after someone taps **Use my
location to pick an area**; it selects a nearby service area on the device and does not send or
store the person's location.

## Adding more native device features later

The app uses the web platform's own geolocation and camera inside the WebView. To use the native
equivalents, install the plugin, run `npm run cap:sync`, and add the permission strings:

```bash
npm install @capacitor/geolocation @capacitor/camera
npm run cap:sync
```

- **iOS** (`ios/App/App/Info.plist`): `NSLocationWhenInUseUsageDescription`,
  `NSCameraUsageDescription`, etc.
- **Android** (`android/app/src/main/AndroidManifest.xml`): the matching `<uses-permission>`
  entries.

## Store listing checklist

- Developer accounts: Apple Developer Program ($99/yr) and Google Play ($25 once).
- Privacy policy URL (already at `/privacy`) and a support contact.
- Screenshots per device size, a short description, and the category (Social / Lifestyle).
- Data-safety / privacy questionnaires: Wedaj collects account info and location for
  check-ins — declare these accurately.
