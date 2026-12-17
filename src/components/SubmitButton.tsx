"use client";

// The main button of a form: shows a spinner and "Saving…" while the form is being sent, so nobody taps twice.
import { useFormStatus } from "react-dom";

export function SubmitButton({ label, pending, className = "btn btn-primary w-full", testId, analyticsEvent }: { label: string; pending?: string; className?: string; testId?: string; analyticsEvent?: string }) {
  const { pending: busy } = useFormStatus();
  return (
    <button className={className} disabled={busy} aria-busy={busy} data-testid={testId} data-analytics-event={analyticsEvent}>
      {busy && <span aria-hidden="true" className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />}
      {busy ? pending ?? "Saving…" : label}
    </button>
  );
}
