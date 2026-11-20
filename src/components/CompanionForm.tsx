import { saveCompanionProfile } from "@/app/actions/profile";
import { PhotoInput } from "@/components/PhotoInput";
import { AREAS, CATEGORIES, CATEGORY_KEYS, GOOD_TO_KNOW, GOOD_TO_KNOW_KEYS, LANGUAGES, MIN_AGE } from "@/lib/constants";

type Profile = {
  bio: string; categories: string; areas: string; languages: string; hourlyRate: number; personality: string; interests: string;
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
        <label key={o.value} className="flex min-h-11 items-center gap-2 rounded-full border-2 border-line bg-white px-4 has-[:checked]:border-brand has-[:checked]:bg-green-50">
          <input type="checkbox" name={name} value={o.value} defaultChecked={selected.includes(o.value)} className="h-4 w-4" />
          {o.label}
        </label>
      ))}
    </div>
  );
}

/** The companion's public details. Used at sign-up ("About you", short) and on the Profile page (everything). */
export function CompanionForm({ p, name, lang, needsPhoto, editing }: { p: Profile; name?: string; lang: string; needsPhoto: boolean; editing: boolean }) {
  const offer = (
    <div className="field">
      <span className="label">What you offer</span>
      <Chips name="categories" selected={p?.categories.split(",") ?? []}
        options={CATEGORY_KEYS.map((k) => ({ value: k, label: lang === "am" ? CATEGORIES[k].labelAm : CATEGORIES[k].label }))} />
    </div>
  );
  const area = (
    <div className="field">
      <span className="label">Areas you meet in</span>
      <Chips name="areas" options={AREAS.map((a) => ({ value: a, label: a }))} selected={p?.areas.split(",") ?? []} />
    </div>
  );
  const price = (
    <div className="field">
      <label className="label" htmlFor="hourlyRate">Your price per hour (ETB)</label>
      <input id="hourlyRate" name="hourlyRate" type="number" inputMode="numeric" min={200} max={3000} step={50} required defaultValue={p?.hourlyRate ?? 500} />
    </div>
  );
  const bio = (rows: number) => (
    <div className="field">
      <label className="label" htmlFor="bio">{editing ? "About you" : "A few words about you"}</label>
      <textarea id="bio" name="bio" required minLength={10} maxLength={800} rows={rows} className="!min-h-0" defaultValue={p?.bio ?? ""}
        placeholder="I love coffee, history and showing people around Addis." />
      {editing && <p className="mt-1 text-xs muted">What you enjoy, what people love doing with you. No phone numbers or social media.</p>}
    </div>
  );
  const languages = (
    <div className="field">
      <span className="label">Languages you speak</span>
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
      <form action={saveCompanionProfile} className="card">
        <PhotoInput name="photo" label="Photo of your face" hint="Clear and recent. No sunglasses." capture="user" required={needsPhoto} testId="companion-photo" />
        {bio(3)}
        {offer}
        {area}
        {price}
        <details className="field">
          <summary className="cursor-pointer text-sm text-brand">More (optional): languages, personality, interests</summary>
          <div className="mt-3 space-y-3">
            {languages}
            {text("personality", "Personality (e.g. Calm, Funny)", p?.personality, "Calm, Curious")}
            {text("interests", "Interests (e.g. Art, Football)", p?.interests, "Art, Football")}
          </div>
        </details>
        <button className="btn btn-primary w-full">Next: ID check</button>
      </form>
    );
  }

  const thisYear = new Date().getFullYear();
  return (
    <form action={saveCompanionProfile} className="card" data-testid="companion-edit">
      <input type="hidden" name="from" value="profile" />
      <Section title="Basics">
        <PhotoInput name="photo" label="Change your main photo" hint="Clear and recent. No sunglasses." capture="user" required={false} testId="companion-photo" />
        <div className="field">
          <label className="label" htmlFor="name">First name</label>
          <input id="name" name="name" type="text" required minLength={2} maxLength={40} defaultValue={name} />
        </div>
        {text("headline", "Headline (shown on your card)", p?.headline, "Piassa history lover and coffee guide", 70)}
        <div className="grid grid-cols-2 gap-3">
          <div className="field">
            <label className="label" htmlFor="birthYear">Year born</label>
            <input id="birthYear" name="birthYear" type="number" inputMode="numeric" min={thisYear - 90} max={thisYear - MIN_AGE} defaultValue={p?.birthYear ?? ""} placeholder="1999" />
          </div>
          {text("occupation", "Work or study", p?.occupation, "Tourism student", 60)}
        </div>
      </Section>
      <Section title="About you">
        {bio(5)}
        {offer}
        {area}
        {price}
      </Section>
      <Section title="Personality">
        {languages}
        {text("personality", "Personality, up to 4 words", p?.personality, "Calm, Curious, Funny")}
        {text("interests", "Interests, up to 4", p?.interests, "Art, Football, Books")}
        <div className="field">
          <span className="label">Good to know</span>
          <Chips name="goodToKnow" selected={p?.goodToKnow?.split(",") ?? []}
            options={GOOD_TO_KNOW_KEYS.map((k) => ({ value: k, label: lang === "am" ? GOOD_TO_KNOW[k].labelAm : GOOD_TO_KNOW[k].label }))} />
        </div>
      </Section>
      <Section title="Your Addis">
        {text("favoriteSpots", "Favourite spots, up to 5", p?.favoriteSpots, "Tomoca, National Museum, Entoto Park", 160)}
        <div className="field">
          <label className="label" htmlFor="idealMeetup">A perfect meet-up with me</label>
          <textarea id="idealMeetup" name="idealMeetup" maxLength={300} rows={3} className="!min-h-0" defaultValue={p?.idealMeetup ?? ""}
            placeholder="A slow coffee ceremony in Piassa, then a walk to the old cinema and the best ambasha in town." />
        </div>
      </Section>
      <button className="btn btn-primary w-full">Save changes</button>
    </form>
  );
}
