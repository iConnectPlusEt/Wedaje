"use client";

// EN / አማ switch. Stays on the same page (and keeps its search), instead of jumping to the home page.
import { usePathname, useSearchParams } from "next/navigation";
import { setLanguage } from "@/app/actions/auth";

export function LanguageSwitch({ lang }: { lang: "en" | "am" }) {
  const path = usePathname();
  const qs = useSearchParams().toString();
  const btn = (on: boolean) => `whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${on ? "bg-white text-brand shadow-sm" : "text-muted"}`;
  return (
    <form action={setLanguage} className="flex shrink-0 items-center rounded-full bg-soft p-0.5">
      <input type="hidden" name="back" value={`${path}${qs ? `?${qs}` : ""}`} />
      <button name="lang" value="en" className={btn(lang === "en")} aria-label="English" aria-pressed={lang === "en"} data-analytics-event="language_english">EN</button>
      <button name="lang" value="am" className={btn(lang === "am")} aria-label="አማርኛ" aria-pressed={lang === "am"} data-analytics-event="language_amharic">አማ</button>
    </form>
  );
}
