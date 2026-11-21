import { cookies } from "next/headers";
import { FLASH_COOKIE } from "@/app/actions/helpers";
import { ClearFlash } from "./ClearFlash";

/** Shows the one-time message an action left (see backWith). Messages never come from the address bar. */
export async function Flash() {
  const raw = (await cookies()).get(FLASH_COOKIE)?.value;
  if (!raw) return null;
  let f: { kind?: string; message?: string } = {};
  try { f = JSON.parse(raw); } catch { return <ClearFlash />; }
  if (!f.message) return <ClearFlash />;
  const error = f.kind === "error";
  return (
    <>
      <div role={error ? "alert" : "status"} data-testid="flash"
        className={`mb-4 rounded-xl border p-3 ${error ? "border-danger/40 bg-danger-soft text-danger" : "border-brand-soft bg-brand-soft text-brand-dark"}`}>
        {f.message}
      </div>
      <ClearFlash />
    </>
  );
}
