import Link from "next/link";
import { Suspense } from "react";
import { logout } from "@/app/actions/auth";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { getT } from "@/i18n";
import { getCurrentUser, isAdmin } from "@/lib/auth";

/** Top bar: one clean row. On phones the tab bar at the bottom does the navigation; on bigger screens the links sit here. */
export async function NavBar() {
  const user = await getCurrentUser();
  const { t, lang } = await getT();
  const link = "whitespace-nowrap rounded-full px-3 py-2 text-sm font-medium text-ink hover:bg-soft";
  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-white/80 backdrop-blur-xl backdrop-saturate-150">
      <div className="mx-auto flex max-w-5xl items-center gap-1.5 px-4 py-2">
        <Link href="/" className="mr-auto flex items-baseline gap-1.5 whitespace-nowrap" aria-label="Wedaj home">
          <span className="text-xl font-bold tracking-tight text-ink">Wedaj</span>
          <span className="hidden text-xs font-medium text-muted min-[420px]:inline">ወዳጅ</span>
        </Link>
        <nav className="hidden items-center gap-1 sm:flex" aria-label="Main">
          <Link className={link} href="/companions">{t("nav.browse")}</Link>
          <Link className={link} href="/earn">{t("earn.nav")}</Link>
          {user && <Link className={link} href="/messages">{t("msg.tab")}</Link>}
          {user && <Link className={link} href="/dashboard">{t("nav.dashboard")}</Link>}
          {isAdmin(user) && <Link className={link} href="/admin">{t("nav.admin")}</Link>}
          <Link className={link} href="/safety">{t("nav.safety")}</Link>
          {user && <Link className={link} href="/profile">{t("tab.profile")}</Link>}
          {user && <form action={logout}><button className={link}>{t("nav.logout")}</button></form>}
        </nav>
        <Suspense fallback={<span className="w-20" />}><LanguageSwitch lang={lang} /></Suspense>
        {!user && (
          <>
            <Link className="whitespace-nowrap px-1.5 py-2 text-sm font-medium text-brand" href="/login">{t("nav.login")}</Link>
            <Link className="inline-flex whitespace-nowrap rounded-full bg-ink px-3.5 py-1.5 text-sm font-semibold text-white" href="/signup">{t("nav.signup")}</Link>
          </>
        )}
      </div>
    </header>
  );
}
