import { saveCompanionProfile } from "@/app/actions/profile";
import { Notice } from "@/components/Notice";
import { getT } from "@/i18n";
import { requireUser } from "@/lib/auth";
import { AREAS, CATEGORIES, CATEGORY_KEYS, LANGUAGES } from "@/lib/constants";

function Checks({ name, options, selected }: { name: string; options: { value: string; label: string }[]; selected: string[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <label key={o.value} className="flex min-h-12 items-center gap-2 rounded-full border border-line bg-white px-4">
          <input type="checkbox" name={name} value={o.value} defaultChecked={selected.includes(o.value)} className="h-5 w-5" />
          {o.label}
        </label>
      ))}
    </div>
  );
}

export default async function BecomeCompanionPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireUser("/become-companion");
  const { error } = await searchParams;
  const { t, lang } = await getT();
  const p = user.profile;
  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-2 text-2xl font-bold">{t("companion.title")}</h1>
      <p className="mb-4 rounded-xl border border-brand/30 bg-green-50 p-3 text-brand-dark">{t("companion.promise")}</p>
      <Notice error={error} />
      <form action={saveCompanionProfile} className="card">
        <div className="field">
          <label className="label" htmlFor="bio">{t("companion.bio")}</label>
          <textarea id="bio" name="bio" required minLength={40} defaultValue={p?.bio ?? ""} />
        </div>
        <div className="field">
          <span className="label">{t("companion.services")}</span>
          <Checks
            name="categories"
            options={CATEGORY_KEYS.map((k) => ({ value: k, label: lang === "am" ? CATEGORIES[k].labelAm : CATEGORIES[k].label }))}
            selected={p?.categories.split(",") ?? []}
          />
        </div>
        <div className="field">
          <span className="label">{t("companion.languages")}</span>
          <Checks name="languages" options={LANGUAGES.map((l) => ({ value: l, label: l }))} selected={p?.languages.split(",") ?? []} />
        </div>
        <div className="field">
          <span className="label">{t("companion.areas")}</span>
          <Checks name="areas" options={AREAS.map((a) => ({ value: a, label: a }))} selected={p?.areas.split(",") ?? []} />
        </div>
        <div className="field">
          <label className="label" htmlFor="personality">Your personality, in 2–4 words (e.g. Calm, Curious, Funny)</label>
          <input id="personality" name="personality" maxLength={80} defaultValue={p?.personality ?? ""} />
        </div>
        <div className="field">
          <label className="label" htmlFor="interests">Interests (e.g. Art, Football, Books)</label>
          <input id="interests" name="interests" maxLength={80} defaultValue={p?.interests ?? ""} />
        </div>
        <div className="field">
          <label className="label" htmlFor="hourlyRate">{t("companion.rate")}</label>
          <input id="hourlyRate" name="hourlyRate" type="number" min={200} max={3000} step={50} required defaultValue={p?.hourlyRate ?? 500} />
        </div>
        <label className="field flex items-center gap-3">
          <input type="checkbox" name="womenOnly" defaultChecked={p?.womenOnly ?? false} className="h-6 w-6" />
          <span>{t("companion.womenOnly")}</span>
        </label>
        <label className="field flex items-center gap-3">
          <input type="checkbox" name="publicPlaces" defaultChecked={p?.publicPlaces ?? true} className="h-6 w-6" />
          <span>{t("companion.publicPlaces")}</span>
        </label>
        <button className="btn btn-primary w-full">{t("companion.submit")}</button>
      </form>
    </div>
  );
}
