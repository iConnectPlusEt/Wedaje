import Link from "next/link";
import { savePreferencesAction } from "@/app/actions/preferences";
import { SubmitButton } from "@/components/SubmitButton";
import { getT } from "@/i18n";
import { requireUser } from "@/lib/auth";
import { AREAS, CATEGORIES, CATEGORY_GROUPS, LANGUAGES } from "@/lib/constants";
import { INTERESTS } from "@/lib/match";

export const dynamic = "force-dynamic";
export const metadata = { title: "What do you like?" };

// Tap-to-pick chips: a hidden checkbox inside a label, styled when checked.
const chip = "inline-flex cursor-pointer select-none items-center gap-1 rounded-full bg-soft px-3.5 py-2 text-sm has-[:checked]:bg-ink has-[:checked]:text-white";

export default async function PreferencesPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const user = await requireUser("/preferences");
  const { t, lang } = await getT();
  const { next } = await searchParams;
  const has = (list: string, v: string) => list.split(",").includes(v);
  return (
    <div className="mx-auto max-w-2xl pb-10">
      <h1 className="large-title">{t("pref.title")}</h1>
      <p className="mt-1 text-[15px] text-muted">{t("pref.sub")}</p>
      {user.role === "CUSTOMER" && <p className="mt-3 rounded-xl bg-soft p-3 text-sm text-muted">{lang === "am" ? "እንቅስቃሴዎችዎ፣ ፍላጎቶችዎ እና ቋንቋዎችዎ ሲያነጋግሩት ለወዳጁ ይታያሉ። አካባቢዎና በጀትዎ ግላዊ ናቸው።" : "Your activities, interests and languages are shown to a companion when you message them. Your area and budget stay private."}</p>}
      <form action={savePreferencesAction} className="mt-6 space-y-7" data-testid="prefs-form">
        <input type="hidden" name="next" value={next ?? "/"} />
        <section className="space-y-2">
          <h2 className="font-semibold">{t("pref.activities")}</h2>
          {CATEGORY_GROUPS.map((g) => (
            <div key={g.key} className="flex flex-wrap gap-2">
              {g.items.map((k) => (
                <label key={k} className={chip}>
                  <input type="checkbox" name="likes" value={k} defaultChecked={has(user.likes, k)} className="sr-only" />
                  {lang === "am" ? CATEGORIES[k].labelAm : CATEGORIES[k].label}
                </label>
              ))}
            </div>
          ))}
        </section>
        <section className="space-y-2">
          <h2 className="font-semibold">{t("pref.interests")}</h2>
          <div className="flex flex-wrap gap-2">
            {INTERESTS.map((i) => (
              <label key={i.key} className={chip}>
                <input type="checkbox" name="interests" value={i.key} defaultChecked={has(user.interests, i.key)} className="sr-only" />
                {lang === "am" ? i.am : i.en}
              </label>
            ))}
          </div>
        </section>
        <section className="space-y-2">
          <h2 className="font-semibold">{t("pref.languages")}</h2>
          <div className="flex flex-wrap gap-2">
            {LANGUAGES.map((l) => (
              <label key={l} className={chip}>
                <input type="checkbox" name="languages" value={l} defaultChecked={has(user.prefLanguages, l)} className="sr-only" />
                {l}
              </label>
            ))}
          </div>
        </section>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-sm font-semibold">{t("pref.area")}
            <select name="area" defaultValue={user.prefArea ?? ""} className="mt-1 font-normal">
              <option value="">{t("pref.anywhere")}</option>
              {AREAS.map((a) => <option key={a}>{a}</option>)}
            </select>
          </label>
          <label className="text-sm font-semibold">{t("pref.budget")}
            <select name="budget" defaultValue={user.budget ?? ""} className="mt-1 font-normal">
              <option value="">{t("pref.any")}</option>
              {[300, 500, 800, 1200].map((b) => <option key={b} value={b}>{`≤ ${b} ${lang === "am" ? "ብር" : "ETB"}`}</option>)}
            </select>
          </label>
        </div>
        <div className="space-y-3">
          <SubmitButton label={t("pref.save")} pending={t("common.saving")} testId="prefs-save" />
          <Link href={next ?? "/"} className="block text-center text-sm text-brand" data-testid="prefs-skip">{t("pref.skip")}</Link>
        </div>
      </form>
    </div>
  );
}
