import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import { NavBar } from "@/components/NavBar";
import { BottomNav } from "@/components/BottomNav";
import { getCurrentUser } from "@/lib/auth";
import { unreadCount } from "@/lib/messages";
import { getT } from "@/i18n";
import { DEMO_MODE, paymentsMode } from "@/lib/config";
import Link from "next/link";
import { siteUrl } from "@/lib/contact-info";

const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

const DESCRIPTION = "Book a verified local for coffee, a city tour, an event or conversation practice. Always platonic, always in a public place.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: "Wedaj | Safe, verified company in Addis Ababa",
  description: DESCRIPTION,
  openGraph: { siteName: "Wedaj", type: "website", locale: "en_US", title: "Wedaj | Safe, verified company in Addis Ababa", description: DESCRIPTION },
  twitter: { card: "summary_large_image" },
};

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
        <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
        <footer className="mx-auto max-w-5xl space-y-3 border-t border-line px-4 pb-28 pt-6 text-sm muted sm:pb-8" data-testid="site-footer">
          <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2">
            <Link href="/safety" className="hover:underline">{t("tab.safety")}</Link>
            <Link href="/verification" className="hover:underline">{t("footer.verify")}</Link>
            <Link href="/earn" className="hover:underline">{t("footer.earn")}</Link>
            <Link href="/terms" className="hover:underline">{t("footer.terms")}</Link>
            <Link href="/privacy" className="hover:underline">{t("footer.privacy")}</Link>
            <Link href="/contact" className="hover:underline">{t("footer.contact")}</Link>
          </nav>
          <p>{t("footer.platonic")}</p>
        </footer>
        <BottomNav labels={{ discover: t("tab.discover"), messages: t("msg.tab"), bookings: t("tab.bookings"), safety: t("tab.safety"), profile: t("tab.profile") }} unread={user ? await unreadCount(user.id) : 0} />
      </body>
    </html>
  );
}
