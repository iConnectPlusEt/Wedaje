import Link from "next/link";
import { getT } from "@/i18n";

export default async function NotFound() {
  const { lang } = await getT();
  const am = lang === "am";
  return (
    <div className="mx-auto max-w-md space-y-4 py-10 text-center" data-testid="not-found">
      <p className="text-6xl" aria-hidden="true">🧭</p>
      <h1 className="text-2xl font-bold">{am ? "ይህ ገጽ አልተገኘም" : "We couldn't find that page"}</h1>
      <p className="muted">{am ? "አገናኙ ተቀይሮ ወይም ተሰርዞ ሊሆን ይችላል።" : "The link may have changed, or the page was removed."}</p>
      <Link href="/" className="btn btn-primary">{am ? "ወደ መነሻ ገጽ" : "Back to the home page"}</Link>
    </div>
  );
}
