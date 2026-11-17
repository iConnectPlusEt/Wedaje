export function Stars({ value, count }: { value: number | null; count: number }) {
  if (!count || value == null) return <span className="text-sm muted">New</span>;
  return (
    <span className="text-sm" aria-label={`${value.toFixed(1)} out of 5 from ${count} ratings`}>
      <span className="text-accent">★</span> {value.toFixed(1)} <span className="muted">({count})</span>
    </span>
  );
}
