import { saveCompanionProfile } from "@/app/actions/profile";
import { PhotoInput } from "@/components/PhotoInput";
import { AREAS, CATEGORIES, CATEGORY_KEYS, LANGUAGES } from "@/lib/constants";

type Profile = { bio: string; categories: string; areas: string; languages: string; hourlyRate: number; personality: string; interests: string } | null;

function Chips({ name, options, selected }: { name: string; options: { value: string; label: string }[]; selected: string[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <label key={o.value} className="flex min-h-11 items-center gap-2 rounded-full border-2 border-line bg-white px-4 has-[:checked]:border-brand has-[:checked]:bg-green-50">
          <input type="checkbox" name={name} value={o.value} defaultChecked={selected.includes(o.value)} className="h-4 w-4" />
          {o.label}
        </label>
      ))}
    </div>
  );
}

/** The companion's public details. Used at sign-up ("About you") and on the Profile page to edit. */
export function CompanionForm({ p, name, lang, needsPhoto, editing }: { p: Profile; name?: string; lang: string; needsPhoto: boolean; editing: boolean }) {
  return (
    <form action={saveCompanionProfile} className="card">
      {editing && <input type="hidden" name="from" value="profile" />}
      <PhotoInput name="photo" label={editing ? "Change your photo" : "Photo of your face"} hint="Clear and recent. No sunglasses." capture="user"
        required={needsPhoto} testId="companion-photo" />
      {editing && (
        <div className="field">
          <label className="label" htmlFor="name">First name</label>
          <input id="name" name="name" type="text" required minLength={2} maxLength={40} defaultValue={name} />
        </div>
      )}
      <div className="field">
        <label className="label" htmlFor="bio">A few words about you</label>
        <textarea id="bio" name="bio" required minLength={10} maxLength={800} rows={3} className="!min-h-0" defaultValue={p?.bio ?? ""}
          placeholder="I love coffee, history and showing people around Addis." />
      </div>
      <div className="field">
        <span className="label">What you offer</span>
        <Chips name="categories" selected={p?.categories.split(",") ?? []}
          options={CATEGORY_KEYS.map((k) => ({ value: k, label: lang === "am" ? CATEGORIES[k].labelAm : CATEGORIES[k].label }))} />
      </div>
      <div className="field">
        <span className="label">Your area</span>
        <Chips name="areas" options={AREAS.map((a) => ({ value: a, label: a }))} selected={p?.areas.split(",") ?? []} />
      </div>
      <div className="field">
        <label className="label" htmlFor="hourlyRate">Your price per hour (ETB)</label>
        <input id="hourlyRate" name="hourlyRate" type="number" inputMode="numeric" min={200} max={3000} step={50} required defaultValue={p?.hourlyRate ?? 500} />
      </div>
      <details className="field" open={editing}>
        <summary className="cursor-pointer text-sm text-brand">{editing ? "Languages, personality, interests" : "More (optional): languages, personality, interests"}</summary>
        <div className="mt-3 space-y-3">
          <div>
            <span className="label">Languages</span>
            <Chips name="languages" options={LANGUAGES.map((l) => ({ value: l, label: l }))} selected={p?.languages.split(",") ?? ["Amharic", "English"]} />
          </div>
          <div>
            <label className="label" htmlFor="personality">Personality (e.g. Calm, Funny)</label>
            <input id="personality" name="personality" type="text" maxLength={80} defaultValue={p?.personality ?? ""} />
          </div>
          <div>
            <label className="label" htmlFor="interests">Interests (e.g. Art, Football)</label>
            <input id="interests" name="interests" type="text" maxLength={80} defaultValue={p?.interests ?? ""} />
          </div>
        </div>
      </details>
      <button className="btn btn-primary w-full">{editing ? "Save changes" : "Next: ID check"}</button>
    </form>
  );
}
