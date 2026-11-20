import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import { NavBar } from "@/components/NavBar";
import { BottomNav } from "@/components/BottomNav";
import { getCurrentUser } from "@/lib/auth";
import { unreadCount } from "@/lib/messages";
import { getT } from "@/i18n";
import { DEMO_MODE, paymentsMode } from "@/lib/config";

const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Wedaj | Safe, verified company in Addis Ababa",
  description: "Book a verified local for coffee, a city tour, an event or conversation practice. Always platonic, always in a public place.",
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
        <footer className="mx-auto max-w-5xl px-4 pb-24 pt-8 text-sm muted sm:pb-8">
          Wedaj is strictly platonic. Romantic or sexual services are never offered and lead to a permanent ban.
        </footer>
        <BottomNav labels={{ discover: t("tab.discover"), messages: t("msg.tab"), bookings: t("tab.bookings"), safety: t("tab.safety"), profile: t("tab.profile") }} unread={user ? await unreadCount(user.id) : 0} />
      </body>
    </html>
  );
}
