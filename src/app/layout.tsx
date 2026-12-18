import Link from "next/link";
import type { Metadata, Viewport } from "next";
import "./globals.css";
import { NavBar } from "@/components/NavBar";
import { BottomNav } from "@/components/BottomNav";
import { Flash } from "@/components/Flash";
import { InstallApp } from "@/components/InstallApp";
import { NativeApp } from "@/components/NativeApp";
import { getCurrentUser } from "@/lib/auth";
import { LiveUnread } from "@/components/LiveUnread";
import { getT } from "@/i18n";
import { DEMO_MODE, paymentsMode } from "@/lib/config";
import { siteUrl } from "@/lib/site";
import { ProfileCompletionPrompt } from "@/components/ProfileCompletionPrompt";
import { VercelAnalytics } from "@/components/VercelAnalytics";
import { ProductTelemetry } from "@/components/ProductTelemetry";


export const SITE_URL = siteUrl();

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getT();
  const am = lang === "am";
  const title = am ? "ወዳጅ | በአዲስ አበባ ወዳጅ በሰዓት ይቅጠሩ" : "Wedaj | Hire a local friend in Addis, by the hour";
  const description = am
    ? "በአዲስ አበባ ወዳጅ በሰዓት ይቅጠሩ፦ ከተማዋን የሚያሳይዎ፣ እንግሊዝኛ የሚለማመድዎ ወይም ዝግጅት ላይ አብሮዎት የሚሄድ። መታወቂያቸው የተረጋገጠ፣ ሁልጊዜ በሕዝብ ቦታ፣ የፍቅር ቀጠሮ አይደለም።"
    : "Hire a local friend in Addis Ababa by the hour: to show you around, practise English, or come with you to an event. ID-checked, always in public places, never dating.";
  return {
    metadataBase: new URL(SITE_URL),
    applicationName: "Wedaj",
    referrer: "strict-origin-when-cross-origin",
    appleWebApp: { capable: true, title: "Wedaj", statusBarStyle: "default" },
    title: { default: title, template: am ? "%s | ወዳጅ" : "%s | Wedaj" },
    description,
    openGraph: { title, description, siteName: "Wedaj", type: "website", locale: am ? "am_ET" : "en_US" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#f8f5ec" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { t, lang } = await getT();
  const user = await getCurrentUser();
  const setupPrompt = user?.role === "COMPANION"
    ? !user.profile
      ? { href: "/become-companion", title: t("setup.companionTitle"), description: t("setup.companionText"), action: t("setup.companionAction") }
      : user.verificationStatus === "UNVERIFIED" || user.verificationStatus === "REJECTED"
        ? { href: "/verify", title: t("setup.verifyTitle"), description: t("setup.verifyText"), action: t("setup.verifyAction") }
        : null
    : user && !user.prefsSetAt
      ? { href: "/preferences", title: t("setup.customerTitle"), description: t("setup.customerText"), action: t("setup.customerAction") }
      : user && user.role !== "COMPANION" && !user.photo && !user.pendingPhoto
        ? { href: "/profile", title: t("setup.customerPhotoTitle"), description: t("setup.customerPhotoText"), action: t("setup.customerPhotoAction") }
        : null;
  return (
    <html lang={lang}>
      <body className="min-h-screen antialiased">
        {/* Chillax, Hum's Latin face, and Noto Sans Ethiopic load in the browser so builds don't depend on remote font fetches. */}
        <link rel="preconnect" href="https://api.fontshare.com" crossOrigin="" />
        <link rel="stylesheet" href="https://api.fontshare.com/v2/css?f[]=chillax@500,600&display=swap" precedence="default" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+Ethiopic:wght@500;600&display=swap" precedence="default" />
        {DEMO_MODE ? (
          <div className="bg-soft px-4 py-1 text-center text-[11px] leading-4 text-muted" role="note">
            {t("demo.banner")}
          </div>
        ) : (
          paymentsMode() === "off" && (
            <div className="bg-soft px-4 py-1 text-center text-[11px] leading-4 text-muted" role="note">
              {t("pilot.banner")}
            </div>
          )
        )}
        <NavBar user={user} />
        <main className="mx-auto max-w-5xl px-4 py-4 sm:py-6">
          <Flash fixLabel={t("form.goToError")} />
          {setupPrompt && <ProfileCompletionPrompt {...setupPrompt} />}
          {children}
        </main>
        <footer className="mx-auto max-w-5xl space-y-3 px-4 pb-28 pt-8 text-sm text-muted sm:pb-10" data-testid="footer">
          <nav aria-label="Footer" className="flex flex-wrap gap-x-4 gap-y-2">
            <Link href="/how-it-works" className="hover:underline" data-testid="how-link">{t("nav.how")}</Link>
            {user?.role !== "COMPANION" && <Link href="/earn" className="hover:underline" data-testid="home-earn">{t("home4.earn")}</Link>}
            <Link href="/safety" className="hover:underline">{t("nav.safety")}</Link>
            <Link href="/about" className="hover:underline">{t("ft.about")}</Link>
            <Link href="/contact" className="hover:underline">{t("ft.contact")}</Link>
            <Link href="/terms" className="hover:underline">{t("ft.terms")}</Link>
            <Link href="/privacy" className="hover:underline">{t("ft.privacy")}</Link>
          </nav>
          <p>{t("ft.platonic")}</p>
        </footer>
        <InstallApp labels={{ title: t("app.title"), text: t("app.text"), install: t("app.install"), later: t("app.later"), ios: t("app.ios"), android: t("app.android") }} />
        <NativeApp />
        <BottomNav labels={{ discover: t("tab.discover"), messages: t("msg.tab"), bookings: t("tab.bookings"), safety: t("tab.safety"), profile: t("tab.profile") }} />
        {user && <LiveUnread initial={0} initialBookingCount={0} latestAt={null} labels={{ newFrom: t("msg.newFrom"), open: t("msg.openChat"), close: t("msg.closePopup"), bookingNeedsReply: t("booking.needsReply"), bookingOpen: t("booking.openUpdate") }} />}
        <VercelAnalytics />
        <ProductTelemetry />
      </body>
    </html>
  );
}
