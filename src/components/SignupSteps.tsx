import { getT } from "@/i18n";
import type { DictKey } from "@/i18n/en";

// The progress bar shown on every sign-up screen, so people always know how far they are.
export async function SignupSteps({ steps, current }: { steps: DictKey[]; current: number }) {
  const { t } = await getT();
  const n = Math.min(current + 1, steps.length);
  return (
    <div className="mb-5" data-testid="signup-steps">
      <p className="mb-2 text-sm muted">
        {t("steps.of").replace("{n}", String(n)).replace("{total}", String(steps.length))} · <strong className="text-ink">{t(steps[current])}</strong>
      </p>
      <div aria-hidden="true" className="grid gap-1" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
        {steps.map((s, i) => <span key={s} className={`h-1.5 rounded ${i <= current ? "bg-brand" : "bg-line"}`} />)}
      </div>
    </div>
  );
}

export const CUSTOMER_STEPS: DictKey[] = ["steps.account", "steps.id", "steps.done"];
export const COMPANION_STEPS: DictKey[] = ["steps.account", "steps.about", "steps.id", "steps.done"];
