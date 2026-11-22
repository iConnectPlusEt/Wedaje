import Link from "next/link";
import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import { NavBar } from "@/components/NavBar";
import { BottomNav } from "@/components/BottomNav";
import { Flash } from "@/components/Flash";
import { InstallApp } from "@/components/InstallApp";
import { getCurrentUser } from "@/lib/auth";
import { unreadCount } from "@/lib/messages";
import { getT } from "@/i18n";
import { DEMO_MODE, paymentsMode } from "@/lib/config";

const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const SITE_URL = process.env.URL ?? "https://wedaj.netlify.app";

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
    appleWebApp: { capable: true, title: "Wedaj", statusBarStyle: "default" },
    title: { default: title, template: am ? "%s | ወዳጅ" : "%s | Wedaj" },
    description,
    openGraph: { title, description, siteName: "Wedaj", type: "website", locale: am ? "am_ET" : "en_US" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0f766e" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { t, lang } = await getT();
  const user = await getCurrentUser();
  return (
    <html lang={lang} className={geist.variable}>
      <body className="min-h-screen antialiased">
        {DEMO_MODE ? (
          <div className="bg-brand-soft px-4 py-2 text-center text-xs text-brand-dark" role="note">
            {t("demo.banner")}
          </div>
        ) : (
          paymentsMode() === "off" && (
            <div className="bg-brand-soft px-4 py-2 text-center text-xs text-brand-dark" role="note">
              {t("pilot.banner")}
            </div>
          )
        )}
        <NavBar />
        <main className="mx-auto max-w-5xl px-4 py-6"><Flash />{children}</main>
        <footer className="mx-auto max-w-5xl space-y-3 px-4 pb-28 pt-8 text-sm text-muted sm:pb-10" data-testid="footer">
          <nav aria-label="Footer" className="flex flex-wrap gap-x-4 gap-y-2">
            <Link href="/how-it-works" className="hover:underline">{t("nav.how")}</Link>
            <Link href="/about" className="hover:underline">About</Link>
            <Link href="/safety" className="hover:underline">Safety</Link>
            <Link href="/terms" className="hover:underline">Terms</Link>
            <Link href="/privacy" className="hover:underline">Privacy</Link>
            <Link href="/contact" className="hover:underline">Contact</Link>
            <Link href="/earn" className="hover:underline">Become a local friend</Link>
          </nav>
          <p>Wedaj is strictly platonic. Romantic or sexual services are never offered and lead to a permanent ban.</p>
        </footer>
        <InstallApp labels={{ title: t("app.title"), text: t("app.text"), install: t("app.install"), later: t("app.later"), ios: t("app.ios") }} />
        <BottomNav labels={{ discover: t("tab.discover"), messages: t("msg.tab"), bookings: t("tab.bookings"), safety: t("tab.safety"), profile: t("tab.profile") }} unread={user ? await unreadCount(user.id) : 0} />
      </body>
    </html>
  );
}
