import { readFlash } from "@/lib/flash";

/**
 * Shows an error or notice message.
 * `error` and `notice` come from the URL and are only shown if the server signed them (see lib/flash).
 * Pass `trusted` only for text written in code (e.g. a translation), never for anything from the URL.
 */
export function Notice({ error, notice, trusted }: { error?: string; notice?: string; trusted?: { error?: string; notice?: string } }) {
  const err = trusted?.error ?? readFlash(error);
  const note = trusted?.notice ?? readFlash(notice);
  if (!err && !note) return null;
  return (
    <>
      {err && (
        <div role="alert" className="mb-4 rounded-xl border border-danger/40 bg-red-50 p-3 text-danger">
          {err}
        </div>
      )}
      {note && (
        <div role="status" className="mb-4 rounded-xl border border-brand-soft bg-brand-soft p-3 text-brand-dark">
          {note}
        </div>
      )}
    </>
  );
}
