import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { getT } from "@/i18n";
import { logout, setLanguage } from "@/app/actions/auth";

export async function NavBar() {
  const user = await getCurrentUser();
  const { t, lang } = await getT();
  return (
    <header className="border-b border-line bg-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-3">
        <Link href="/" className="text-xl font-bold text-brand">
          ወዳጅ <span className="text-base font-semibold text-ink">Wedaj</span>
        </Link>
        <form action={setLanguage} className="flex items-center gap-1">
          <input type="hidden" name="back" value="/" />
          <button name="lang" value="en" className={`rounded-full px-3 py-1 text-sm ${lang === "en" ? "bg-brand text-white" : "text-muted"}`} aria-label="English">
            EN
          </button>
          <button name="lang" value="am" className={`rounded-full px-3 py-1 text-sm ${lang === "am" ? "bg-brand text-white" : "text-muted"}`} aria-label="አማርኛ">
            አማ
          </button>
        </form>
      </div>
      <nav className="mx-auto flex max-w-5xl flex-wrap items-center gap-1 px-3 pb-2 text-sm" aria-label="Main">
        <Link className="whitespace-nowrap rounded-full px-3 py-2 hover:bg-stone-100" href="/companions">{t("nav.browse")}</Link>
        {user ? (
          <>
            <Link className="whitespace-nowrap rounded-full px-3 py-2 hover:bg-stone-100" href="/dashboard">{t("nav.dashboard")}</Link>
            {user.role === "CUSTOMER" && (
              <Link className="whitespace-nowrap rounded-full px-3 py-2 hover:bg-stone-100" href="/become-companion">{t("nav.becomeCompanion")}</Link>
            )}
            {user.role === "ADMIN" && (
              <Link className="whitespace-nowrap rounded-full px-3 py-2 hover:bg-stone-100" href="/admin">{t("nav.admin")}</Link>
            )}
          </>
        ) : (
          <Link className="whitespace-nowrap rounded-full px-3 py-2 hover:bg-stone-100" href="/signup?as=companion">{t("nav.becomeCompanion")}</Link>
        )}
        <Link className="whitespace-nowrap rounded-full px-3 py-2 hover:bg-stone-100" href="/safety">{t("nav.safety")}</Link>
        <span className="flex-1" />
        {user ? (
          <form action={logout}>
            <button className="whitespace-nowrap rounded-full px-3 py-2 hover:bg-stone-100">
              {t("nav.logout")} ({user.name})
            </button>
          </form>
        ) : (
          <>
            <Link className="whitespace-nowrap rounded-full px-3 py-2 hover:bg-stone-100" href="/login">{t("nav.login")}</Link>
            <Link className="btn btn-primary !min-h-0 !py-2" href="/signup">{t("nav.signup")}</Link>
          </>
        )}
      </nav>
    </header>
  );
}
