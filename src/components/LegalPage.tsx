// Shared layout for the Terms, Privacy, About and Contact pages: a title, an Amharic summary and plain sections.
export function LegalPage({ title, updated, amharic, sections, children }: {
  title: string;
  updated?: string;
  amharic?: string;
  sections?: { h: string; items: React.ReactNode[] }[];
  children?: React.ReactNode;
}) {
  return (
    <div className="mx-auto max-w-2xl space-y-5" data-testid="legal-page">
      <div>
        <h1 className="text-3xl font-bold">{title}</h1>
        {updated && <p className="text-sm text-muted">Last updated {updated}</p>}
      </div>
      {amharic && <p className="rounded-2xl bg-soft p-4" lang="am">{amharic}</p>}
      {children}
      {sections?.map((s) => (
        <section key={s.h} className="space-y-2">
          <h2 className="text-xl font-bold">{s.h}</h2>
          <ul className="list-disc space-y-1.5 pl-5">{s.items.map((i, k) => <li key={k}>{i}</li>)}</ul>
        </section>
      ))}
    </div>
  );
}
