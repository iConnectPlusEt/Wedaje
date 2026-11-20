import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { getT } from "@/i18n";
import { logout, setLanguage } from "@/app/actions/auth";

/** Top bar. On phones it is one short row (logo, language, sign in); the tab bar at the bottom does the rest. */
export async function NavBar() {
  const user = await getCurrentUser();
  const { t, lang } = await getT();
  const link = "whitespace-nowrap rounded-full px-3 py-2 hover:bg-stone-100";
  return (
    <header className="border-b border-line bg-white">
      <div className="mx-auto flex max-w-5xl items-center gap-2 px-4 py-2.5">
        <Link href="/" className="mr-auto whitespace-nowrap text-xl font-bold text-brand">
          ወዳጅ <span className={`text-base font-semibold text-ink ${user ? "" : "hidden min-[400px]:inline"}`}>Wedaj</span>
        </Link>
        <form action={setLanguage} className="flex shrink-0 items-center">
          <input type="hidden" name="back" value="/" />
          <button name="lang" value="en" className={`whitespace-nowrap rounded-full px-2.5 py-1 text-sm ${lang === "en" ? "bg-brand text-white" : "text-muted"}`} aria-label="English">EN</button>
          <button name="lang" value="am" className={`whitespace-nowrap rounded-full px-2.5 py-1 text-sm ${lang === "am" ? "bg-brand text-white" : "text-muted"}`} aria-label="አማርኛ">አማ</button>
        </form>
        {!user && (
          <>
            <Link className="whitespace-nowrap px-2 py-2 text-sm" href="/login">{t("nav.login")}</Link>
            <Link className="btn btn-primary shrink-0 whitespace-nowrap !min-h-0 !px-4 !py-2 text-sm" href="/signup">{t("nav.signup")}</Link>
          </>
        )}
      </div>
      <nav className="mx-auto hidden max-w-5xl flex-wrap items-center gap-1 px-3 pb-2 text-sm sm:flex" aria-label="Main">
        <Link className={link} href="/companions">{t("nav.browse")}</Link>
        {user && <Link className={link} href="/dashboard">{t("nav.dashboard")}</Link>}
        {!user && <Link className={link} href="/signup?as=companion">{t("nav.becomeCompanion")}</Link>}
        {user?.role === "ADMIN" && <Link className={link} href="/admin">{t("nav.admin")}</Link>}
        <Link className={link} href="/safety">{t("nav.safety")}</Link>
        <span className="flex-1" />
        {user && (
          <>
            <Link className={link} href="/profile">{t("tab.profile")} ({user.name})</Link>
            <form action={logout}><button className={link}>{t("nav.logout")}</button></form>
          </>
        )}
      </nav>
    </header>
  );
}
