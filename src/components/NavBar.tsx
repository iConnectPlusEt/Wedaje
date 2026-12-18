import Link from "next/link";
import { BookingBadge, UnreadBadge } from "@/components/LiveUnread";
import { Suspense } from "react";
import { logout } from "@/app/actions/auth";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { Logo } from "@/components/Logo";
import { getT } from "@/i18n";
import { isAdmin, type CurrentUser } from "@/lib/auth";

/** Top bar: one clean row. On phones the tab bar at the bottom does the navigation; on bigger screens the links sit here. */
export async function NavBar({ user }: { user: CurrentUser | null }) {
  const { t, lang } = await getT();
  const link = "whitespace-nowrap rounded-full px-3 py-2 text-sm font-medium text-ink hover:bg-soft";
  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-bg/85 backdrop-blur-xl backdrop-saturate-150">
      <div className="mx-auto flex max-w-5xl items-center gap-1.5 px-4 py-2">
        <Link href="/" className="mr-auto flex items-center gap-2 whitespace-nowrap" aria-label="Wedaj home" data-testid="logo" data-analytics-event="home_logo">
          <Logo />
          <span className="hidden font-[family-name:var(--font-ethiopic)] text-xs font-bold text-brand min-[420px]:inline">ወዳጅ</span>
        </Link>
        <nav className="hidden items-center gap-1 sm:flex" aria-label="Main">
          <Link className={link} href="/companions" data-analytics-event="nav_browse">{t("nav.browse")}</Link>
          <Link className={link} href="/earn" data-analytics-event="nav_earn">{t("earn.nav")}</Link>
          {user && <Link className={link} href="/messages" data-analytics-event="nav_messages_top">{t("msg.tab")}<UnreadBadge /></Link>}
          {user && <Link className={link} href="/dashboard" data-analytics-event="nav_dashboard">{t("nav.dashboard")}<BookingBadge /></Link>}
          {isAdmin(user) && <Link className={link} href="/admin">{t("nav.admin")}</Link>}
          <Link className={link} href="/safety" data-analytics-event="nav_safety_top">{t("nav.safety")}</Link>
          {user && <Link className={link} href="/profile" data-analytics-event="nav_profile_top">{t("tab.profile")}</Link>}
          {user && <form action={logout}><button className={link} data-analytics-event="nav_logout">{t("nav.logout")}</button></form>}
        </nav>
        <Suspense fallback={<span className="w-20" />}><LanguageSwitch lang={lang} /></Suspense>
        {!user && (
          <>
            <Link className="whitespace-nowrap px-1.5 py-2 text-sm font-medium text-brand" href="/login" data-analytics-event="nav_login">{t("nav.login")}</Link>
            <Link className="inline-flex whitespace-nowrap rounded-[var(--radius-stock)] bg-brand px-4 py-2 text-sm font-semibold text-white" href="/signup" data-analytics-event="nav_signup">{t("nav.signup")}</Link>
          </>
        )}
      </div>
    </header>
  );
}
