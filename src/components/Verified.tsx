// The one "this person's ID and selfie were checked by Wedaj" cue, so it reads the same everywhere.
export function Verified({ label, className = "", testId }: { label: string; className?: string; testId?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 font-medium text-brand ${className}`} data-testid={testId}>
      <span aria-hidden="true">✓</span> {label}
    </span>
  );
}
