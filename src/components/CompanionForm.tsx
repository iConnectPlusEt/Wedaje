import { saveCompanionProfile } from "@/app/actions/profile";
import type { T } from "@/i18n";
import { DraftSaver } from "./DraftSaver";
import { SubmitButton } from "./SubmitButton";
import { PhotoInput } from "@/components/PhotoInput";
import { MAX_RATE, MIN_RATE, parseActivityPrices } from "@/lib/pricing";
import { isCategory, type CategoryKey, AREAS, CATEGORIES, CATEGORY_GROUPS, GOOD_TO_KNOW, GOOD_TO_KNOW_KEYS, LANGUAGES, latestBirthDate } from "@/lib/constants";

type Profile = {
  bio: string; categories: string; areas: string; languages: string; hourlyRate: number; activityPrices?: string; personality: string; interests: string;
  headline?: string; birthYear?: number | null; occupation?: string; favoriteSpots?: string; idealMeetup?: string; goodToKnow?: string;
} | null;

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <fieldset className="mb-5 border-t border-line pt-4 first:border-t-0 first:pt-0">
    <legend className="float-left mb-3 w-full text-base font-bold">{title}</legend>
    <div className="clear-both">{children}</div>
  </fieldset>
);

function Chips({ name, options, selected }: { name: string; options: { value: string; label: string }[]; selected: string[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <label key={o.value} className="flex min-h-11 items-center gap-2 rounded-full border-2 border-line bg-white px-4 has-[:checked]:border-brand has-[:checked]:bg-brand-soft">
          <input type="checkbox" name={name} value={o.value} defaultChecked={selected.includes(o.value)} className="h-4 w-4" />
          {o.label}
        </label>
      ))}
    </div>
  );
}

/** The companion's public details. Used at sign-up ("About you", short) and on the Profile page (everything). */
export function CompanionForm({ p, name, lang, needsPhoto, editing, t, birthDate }: { p: Profile; name?: string; lang: string; needsPhoto: boolean; editing: boolean; t: T; birthDate?: string }) {
  const texts = { ready: t("ph.ready"), done: t("ph.done"), tap: t("ph.tap"), gallery: t("ph.gallery"), camera: t("ph.camera"), dark: t("photo.dark") };
  const picked = p?.categories.split(",") ?? [];
  const offer = (
    <fieldset className="field" data-testid="offer-groups">
      <legend className="label">{t("cf.offer")}</legend>
      <p className="mb-2 text-xs muted">{t("cf.offerHelp")}</p>
      <div className="space-y-3">
        {CATEGORY_GROUPS.map((g) => (
          <div key={g.key}>
            <p className="mb-1 text-sm font-medium text-muted">{lang === "am" ? g.labelAm : g.label}</p>
            <Chips name="categories" selected={picked}
              options={g.items.map((k) => ({ value: k, label: lang === "am" ? CATEGORIES[k].labelAm : CATEGORIES[k].label }))} />
          </div>
        ))}
      </div>
    </fieldset>
  );
  const area = (
      <fieldset className="field" data-error-field="areas">
      <legend className="label">{t("cf.areas")}</legend>
      <p className="mb-2 text-xs muted">{t("cf.areaHelp")}</p>
      <Chips name="areas" options={AREAS.map((a) => ({ value: a, label: a }))} selected={p?.areas.split(",") ?? []} />
    </fieldset>
  );
  const price = (
    <div className="field">
      <label className="label" htmlFor="hourlyRate">{t("cf.price")}</label>
      <input id="hourlyRate" name="hourlyRate" type="number" inputMode="numeric" min={MIN_RATE} max={MAX_RATE} step={1} required defaultValue={p?.hourlyRate ?? 500} />
      <p className="mt-1 text-xs muted">{t("cf.priceHelp")}</p>
    </div>
  );
  // Editing only: a different price per activity they offer, or "pay what you want".
  const own = parseActivityPrices(p?.activityPrices);
  const offered = (p?.categories ?? "").split(",").filter(isCategory) as CategoryKey[];
  const activityPrices = offered.length > 0 && (
    <details className="ios-group mb-4" data-testid="activity-prices" open={Object.keys(own).length > 0}>
      <summary className="cursor-pointer list-none px-4 py-3 font-semibold">{t("cf.perActivity")} <span className="text-muted">›</span></summary>
      <input type="hidden" name="pricesForm" value="1" />
      <ul className="bg-white">
        {offered.map((k) => (
          <li key={k} className="flex flex-wrap items-center gap-2 border-t border-line px-4 py-2.5">
            <span className="min-w-0 flex-1 text-sm">{lang === "am" ? CATEGORIES[k].labelAm : CATEGORIES[k].label}</span>
            <input name={`price_${k}`} type="number" inputMode="numeric" min={MIN_RATE} max={MAX_RATE} step={1} placeholder={String(p?.hourlyRate ?? "")}
              defaultValue={own[k] ? own[k] : ""} aria-label={`${CATEGORIES[k].label} price`} className="!min-h-10 !w-28" data-testid={`price-${k}`} />
            <label className="flex items-center gap-1 text-xs"><input type="checkbox" name={`pwyw_${k}`} defaultChecked={own[k] === 0} className="h-4 w-4" data-testid={`pwyw-${k}`} /> {t("price.pwyw")}</label>
          </li>
        ))}
      </ul>
    </details>
  );
  const bio = (rows: number) => (
    <div className="field">
      <label className="label" htmlFor="bio">{editing ? t("cf.about") : t("cf.fewWords")}</label>
      <ul className="mb-2 list-disc space-y-0.5 pl-5 text-sm muted" data-testid="bio-prompts">
        <li>{t("cf.prompt1")}</li><li>{t("cf.prompt2")}</li><li>{t("cf.prompt3")}</li><li>{t("cf.prompt4")}</li>
      </ul>
      <textarea id="bio" name="bio" required minLength={60} maxLength={800} rows={rows} lang={lang === "am" ? "am" : "en"} spellCheck className="!min-h-0" defaultValue={p?.bio ?? ""}
        placeholder={t("cf.bioPlaceholder")} />
      <p className="mt-1 text-xs muted">{t("cf.bioRule")}{editing ? ` ${t("cf.aboutHelp")}` : ""}</p>
    </div>
  );
  const languages = (
    <div className="field">
      <span className="label">{t("cf.languages")}</span>
      <Chips name="languages" options={LANGUAGES.map((l) => ({ value: l, label: l }))} selected={p?.languages.split(",") ?? ["Amharic", "English"]} />
    </div>
  );
  const text = (id: string, label: string, value: string | undefined, placeholder: string, max = 80) => (
    <div className="field">
      <label className="label" htmlFor={id}>{label}</label>
      <input id={id} name={id} type="text" maxLength={max} defaultValue={value ?? ""} placeholder={placeholder} />
    </div>
  );

  if (!editing) {
    return (
      <form action={saveCompanionProfile} className="card" id="companion-signup-form" data-analytics-form="companion_profile">
        <DraftSaver formId="companion-signup-form" />
        <PhotoInput name="photo" label={t("ph.face")} hint={t("ph.faceHint")} capture="user" required={needsPhoto} testId="companion-photo" texts={texts} remember />
        {bio(3)}
        {offer}
        {area}
        {price}
        {activityPrices}
        <details className="field">
          <summary className="cursor-pointer text-sm text-brand">{t("cf.more")}</summary>
          <div className="mt-3 space-y-3">
            {languages}
            {text("personality", t("cf.personality"), p?.personality, "Calm, Curious")}
            {text("interests", t("cf.interests"), p?.interests, "Art, Football")}
          </div>
        </details>
        <SubmitButton label={t("cf.next")} pending={t("common.saving")} analyticsEvent="profile_save" />
      </form>
    );
  }

  return (
    <form action={saveCompanionProfile} className="card" data-testid="companion-edit" id="companion-edit-form" data-analytics-form="companion_profile">
      <DraftSaver formId="companion-edit-form" />
      <input type="hidden" name="from" value="profile" />
      <Section title={t("cf.basics")}>
        <PhotoInput name="photo" label={t("cf.changeMain")} hint={t("ph.faceHint")} capture="user" required={false} testId="companion-photo" texts={texts} />
        <div className="field">
          <label className="label" htmlFor="name">{t("su.name")}</label>
          <input id="name" name="name" type="text" required minLength={2} maxLength={40} defaultValue={name} />
        </div>
        {text("headline", t("cf.headline"), p?.headline, t("cf.headlinePh"), 70)}
        <div className="grid grid-cols-2 gap-3">
          <div className="field">
            <label className="label" htmlFor="birthDate">{t("vf.dob")}</label>
            <input id="birthDate" name="birthDate" type="date" max={latestBirthDate()} min="1936-01-01" defaultValue={birthDate ?? ""} />
          </div>
          {text("occupation", t("cf.work"), p?.occupation, t("cf.workPh"), 60)}
        </div>
      </Section>
      <Section title={t("cf.title")}>
        {bio(5)}
        {offer}
        {area}
        {price}
        {activityPrices}
      </Section>
      <Section title={t("cf.personalitySection")}>
        {languages}
        {text("personality", t("cf.personality"), p?.personality, "Calm, Curious, Funny")}
        {text("interests", t("cf.interests"), p?.interests, "Art, Football, Books")}
        <div className="field">
          <span className="label">{t("cf.good")}</span>
          <Chips name="goodToKnow" selected={p?.goodToKnow?.split(",") ?? []}
            options={GOOD_TO_KNOW_KEYS.map((k) => ({ value: k, label: lang === "am" ? GOOD_TO_KNOW[k].labelAm : GOOD_TO_KNOW[k].label }))} />
        </div>
      </Section>
      <Section title={t("cf.yourAddis")}>
        {text("favoriteSpots", t("cf.spots"), p?.favoriteSpots, "Tomoca, National Museum, Entoto Park", 160)}
        <div className="field">
          <label className="label" htmlFor="idealMeetup">{t("cf.meetup")}</label>
          <textarea id="idealMeetup" name="idealMeetup" maxLength={300} rows={3} className="!min-h-0" defaultValue={p?.idealMeetup ?? ""}
            placeholder={t("cf.meetupPh")} />
        </div>
      </Section>
        <SubmitButton label={t("cf.save")} pending={t("common.saving")} analyticsEvent="profile_save" />
    </form>
  );
}
