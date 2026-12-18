import { cookies } from "next/headers";
import { FLASH_COOKIE } from "@/app/actions/helpers";
import { ClearFlash } from "./ClearFlash";
import { FormFlash } from "./FormFlash";

/** Shows the one-time message an action left (see backWith). Messages never come from the address bar. */
export async function Flash({ fixLabel }: { fixLabel: string }) {
  const raw = (await cookies()).get(FLASH_COOKIE)?.value;
  if (!raw) return null;
  let f: { kind?: string; message?: string; field?: string } = {};
  try { f = JSON.parse(raw); } catch { return <ClearFlash />; }
  if (!f.message) return <ClearFlash />;
  const error = f.kind === "error";
  if (error) return <><FormFlash message={f.message} field={f.field} fixLabel={fixLabel} /><ClearFlash /></>;
  return (
    <>
      <div role="status" data-testid="flash"
        className="mb-4 rounded-xl border border-brand-soft bg-brand-soft p-3 text-brand-dark">
        {f.message}
      </div>
      <ClearFlash />
    </>
  );
}
