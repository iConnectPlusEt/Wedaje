import Link from "next/link";
import { createPlaceAction } from "@/app/actions/places";
import { MapPicker } from "@/components/MapPicker";
import { Notice } from "@/components/Notice";
import { getT } from "@/i18n";
import { requireUser } from "@/lib/auth";
import { AREAS, PLACE_KINDS } from "@/lib/constants";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata = { title: "Add a meeting place | Wedaj" };

export default async function NewPlacePage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const sp = await searchParams;
  const next = sp.next && sp.next.startsWith("/") && !sp.next.startsWith("//") ? sp.next : "/companions";
  const user = await requireUser(`/places/new?next=${encodeURIComponent(next)}`);
  const { lang } = await getT();
  const am = lang === "am";
  const places = await db.venue.findMany({ where: { safeVenue: true, lat: { not: null }, lng: { not: null } }, select: { id: true, name: true, lat: true, lng: true, partner: true } });

  if (user.verificationStatus !== "APPROVED") {
    return (
      <div className="mx-auto max-w-md space-y-3">
        <h1 className="text-2xl font-bold">{am ? "የመገናኛ ቦታ ይጨምሩ" : "Add a meeting place"}</h1>
        <p>{am ? "ቦታ ለመጨመር መጀመሪያ መታወቂያዎን ያረጋግጡ።" : "Verify your ID first. Only verified members can add places."}</p>
        <Link href="/verify" className="btn btn-primary">{am ? "መታወቂያ አረጋግጥ" : "Verify my ID"}</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-bold">{am ? "የመገናኛ ቦታ በካርታ ላይ ይጨምሩ" : "Add a public meeting place on the map"}</h1>
      <p className="muted">
        {am
          ? "ለሕዝብ ክፍት የሆነ፣ ሰው የሚበዛበት ቦታ ይምረጡ (ካፌ፣ ምግብ ቤት፣ የገበያ ማዕከል…)። ቤት፣ የሆቴል ክፍል ወይም የግል ቢሮ አይፈቀድም።"
          : "Pick a busy place that is open to everyone: a café, restaurant, mall, park or museum. Homes, hotel rooms and private offices are never allowed. At public places you check in with your phone's location."}
      </p>
      <Notice error={sp.error} />
      <form action={createPlaceAction} className="card space-y-4" data-testid="place-form">
        <input type="hidden" name="next" value={next} />
        <div className="field">
          <label className="label" htmlFor="name">{am ? "የቦታው ስም" : "Name of the place"}</label>
          <input id="name" name="name" required maxLength={80} placeholder="Tomoca Coffee, Edna Mall…" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="field">
            <label className="label" htmlFor="kind">{am ? "ዓይነት" : "Kind of place"}</label>
            <select id="kind" name="kind" required>
              {Object.entries(PLACE_KINDS).map(([k, v]) => <option key={k} value={k}>{am ? v.labelAm : v.label}</option>)}
            </select>
          </div>
          <div className="field">
            <label className="label" htmlFor="area">{am ? "አካባቢ" : "Area"}</label>
            <select id="area" name="area" required>
              {AREAS.map((a) => <option key={a}>{a}</option>)}
            </select>
          </div>
        </div>
        <div className="field">
          <label className="label" htmlFor="landmark">{am ? "መለያ ምልክት (አማራጭ)" : "Landmark or directions (optional)"}</label>
          <input id="landmark" name="landmark" maxLength={160} placeholder={am ? "ለምሳሌ፦ ከኤድና ሞል አጠገብ፣ 2ኛ ፎቅ" : "e.g. next to Edna Mall, 2nd floor"} />
        </div>
        <MapPicker
          places={places.map((p) => ({ ...p, lat: p.lat!, lng: p.lng! }))}
          labels={{
            search: am ? "ቦታ ይፈልጉ" : "Search for a place",
            searchButton: am ? "ፈልግ" : "Search",
            noResults: am ? "ምንም አልተገኘም። ካርታውን ይንኩ።" : "Nothing found. Tap the map instead.",
            tapHint: am ? "ቦታውን ለማመልከት ካርታውን ይንኩ።" : "Tap the map to mark the exact spot.",
            picked: am ? "ቦታው ተመርጧል" : "Place marked",
            googleLink: am ? "ወይም የGoogle Maps ሊንክ ይለጥፉ" : "Or paste the place's Google Maps link (Share → Copy link)",
            useLink: am ? "ተጠቀም" : "Use link",
            badLink: am ? "ይህ የGoogle Maps ሊንክ አይደለም።" : "That doesn't look like a Google Maps link with a location.",
            myLocation: am ? "አሁን ያለሁበት" : "Use my current location",
          }}
        />
        <label className="flex items-start gap-2">
          <input type="checkbox" name="public" required className="mt-1 h-5 w-5" />
          <span>{am ? "ይህ ለሁሉም ክፍት የሆነ የሕዝብ ቦታ ነው (ቤት፣ የሆቴል ክፍል ወይም የግል ቢሮ አይደለም)።" : "This is a public place open to everyone (not a home, hotel room or private office)."}</span>
        </label>
        <button className="btn btn-primary w-full" data-testid="place-submit">{am ? "ቦታውን ጨምር" : "Add this place"}</button>
      </form>
      <p className="text-sm muted">{am ? "አረንጓዴ ነጥቦች የአጋር ቦታዎች ናቸው፤ ቢጫዎቹ በአባላት የተጨመሩ ናቸው።" : "Green dots are partner venues (staff briefed). Yellow dots are public places other members added."}</p>
    </div>
  );
}
