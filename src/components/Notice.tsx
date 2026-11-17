export function Notice({ error, notice }: { error?: string; notice?: string }) {
  if (!error && !notice) return null;
  if (notice === "submitted") notice = undefined;
  return (
    <>
      {error && (
        <div role="alert" className="mb-4 rounded-xl border border-danger/40 bg-red-50 p-3 text-danger">
          {error}
        </div>
      )}
      {notice && (
        <div role="status" className="mb-4 rounded-xl border border-brand/30 bg-green-50 p-3 text-brand-dark">
          {notice}
        </div>
      )}
    </>
  );
}
