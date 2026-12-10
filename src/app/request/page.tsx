import { conciergeRequestAction } from "@/app/actions/concierge";
import { SubmitButton } from "@/components/SubmitButton";
import { DraftSaver } from "@/components/DraftSaver";
import { getT } from "@/i18n";
import { getCurrentUser } from "@/lib/auth";
import { AREAS, CATEGORIES, CATEGORY_KEYS } from "@/lib/constants";

export const metadata = { title: "Tell us what you need | Wedaj" };

export default async function RequestPage({ searchParams }: { searchParams: Promise<{ activity?: string }> }) {
  const { activity } = await searchParams;
  const { t, lang } = await getT();
  const user = await getCurrentUser();
  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="text-2xl font-bold">{t("cc.title")}</h1>
      <p className="text-muted">{t("cc.lead")}</p>
      <form action={conciergeRequestAction} className="card" data-testid="concierge-form" id="concierge-form">
        <DraftSaver formId="concierge-form" />
        <div className="field">
          <label className="label" htmlFor="activity">{t("cc.what")}</label>
          <select id="activity" name="activity" defaultValue={activity ?? ""}>
            <option value="">{t("cc.activityPrompt")}</option>
            {CATEGORY_KEYS.map((k) => <option key={k} value={k}>{lang === "am" ? CATEGORIES[k].labelAm : CATEGORIES[k].label}</option>)}
          </select>
          <label className="label mt-3" htmlFor="activityOther">{t("cc.activityOtherLabel")}</label>
          <input id="activityOther" name="activityOther" type="text" maxLength={60} placeholder={t("cc.otherPh")} aria-describedby="activity-help" />
          <p id="activity-help" className="mt-1 text-xs muted">{t("cc.activityHelp")}</p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="field">
            <label className="label" htmlFor="area">{t("search.area")}</label>
            <select id="area" name="area" defaultValue="">
              <option value="">{t("cc.anywhere")}</option>
              {AREAS.map((a) => <option key={a}>{a}</option>)}
            </select>
          </div>
          <div className="field">
            <label className="label" htmlFor="when">{t("cc.when")}</label>
            <input id="when" name="when" type="text" maxLength={60} placeholder={t("cc.whenPh")} />
          </div>
        </div>
        <div className="field">
          <label className="label" htmlFor="note">{t("cc.note")}</label>
          <textarea id="note" name="note" maxLength={300} rows={2} className="!min-h-0" />
        </div>
        {!user && (
          <>
            <div className="field">
              <label className="label" htmlFor="name">{t("su.name")}</label>
              <input id="name" name="name" type="text" required minLength={2} maxLength={40} />
            </div>
            <div className="field">
              <label className="label" htmlFor="contact">{t("su.phone")}</label>
              <input id="contact" name="contact" type="text" inputMode="tel" required maxLength={60} placeholder="09XX XXX XXX" />
              <p className="mt-1 text-xs muted">{t("cc.contactHint")}</p>
            </div>
          </>
        )}
        <SubmitButton label={t("cc.send")} pending={t("cc.sending")} />
      </form>
    </div>
  );
}
