import { saveCompanionProfile } from "@/app/actions/profile";
import { Notice } from "@/components/Notice";
import { PhotoInput } from "@/components/PhotoInput";
import { COMPANION_STEPS, SignupSteps } from "@/components/SignupSteps";
import { getT } from "@/i18n";
import { requireUser } from "@/lib/auth";
import { AREAS, CATEGORIES, CATEGORY_KEYS, LANGUAGES } from "@/lib/constants";

function Chips({ name, options, selected, single }: { name: string; options: { value: string; label: string }[]; selected: string[]; single?: boolean }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <label key={o.value} className="flex min-h-11 items-center gap-2 rounded-full border-2 border-line bg-white px-4 has-[:checked]:border-brand has-[:checked]:bg-green-50">
          <input type={single ? "radio" : "checkbox"} name={name} value={o.value} defaultChecked={selected.includes(o.value)} className="h-4 w-4" />
          {o.label}
        </label>
      ))}
    </div>
  );
}

export default async function BecomeCompanionPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireUser("/become-companion");
  const { error } = await searchParams;
  const { lang } = await getT();
  const p = user.profile;
  const editing = !!p && (user.verificationStatus === "PENDING" || user.verificationStatus === "APPROVED");
  return (
    <div className="mx-auto max-w-md">
      {!editing && <SignupSteps steps={COMPANION_STEPS} current={1} />}
      <h1 className="mb-1 text-2xl font-bold">{editing ? "Edit your profile" : "About you"}</h1>
      <p className="mb-4 muted">This is what customers see. You can change it any time.</p>
      <Notice error={error} />
      <form action={saveCompanionProfile} className="card">
        <PhotoInput name="photo" label="Photo of your face" hint="Clear and recent. No sunglasses." capture="user"
          required={!user.photo && !user.pendingPhoto} testId="companion-photo" />
        <div className="field">
          <label className="label" htmlFor="bio">One line about you</label>
          <input id="bio" name="bio" required minLength={10} maxLength={200} defaultValue={p?.bio ?? ""}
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
        <details className="field">
          <summary className="cursor-pointer text-sm text-brand">More (optional): languages, personality, interests</summary>
          <div className="mt-3 space-y-3">
            <div>
              <span className="label">Languages</span>
              <Chips name="languages" options={LANGUAGES.map((l) => ({ value: l, label: l }))} selected={p?.languages.split(",") ?? ["Amharic", "English"]} />
            </div>
            <div>
              <label className="label" htmlFor="personality">Personality (e.g. Calm, Funny)</label>
              <input id="personality" name="personality" maxLength={80} defaultValue={p?.personality ?? ""} />
            </div>
            <div>
              <label className="label" htmlFor="interests">Interests (e.g. Art, Football)</label>
              <input id="interests" name="interests" maxLength={80} defaultValue={p?.interests ?? ""} />
            </div>
          </div>
        </details>
        <button className="btn btn-primary w-full">{editing ? "Save" : "Next: ID check"}</button>
      </form>
    </div>
  );
}
