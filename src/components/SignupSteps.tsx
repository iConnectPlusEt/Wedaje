// The progress bar shown on every sign-up screen, so people always know how far they are.
export function SignupSteps({ steps, current }: { steps: string[]; current: number }) {
  return (
    <div className="mb-5" data-testid="signup-steps">
      <p className="mb-2 text-sm muted">Step {Math.min(current + 1, steps.length)} of {steps.length} · <strong className="text-ink">{steps[current]}</strong></p>
      <div aria-hidden="true" className="grid gap-1" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
        {steps.map((s, i) => <span key={s} className={`h-1.5 rounded ${i <= current ? "bg-brand" : "bg-line"}`} />)}
      </div>
    </div>
  );
}

export const CUSTOMER_STEPS = ["Your account", "ID check", "Done"];
export const COMPANION_STEPS = ["Your account", "About you", "ID check", "Done"];
