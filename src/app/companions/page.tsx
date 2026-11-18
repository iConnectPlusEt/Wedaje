import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { Stars } from "@/components/Stars";
import { getT } from "@/i18n";
import { AREAS, CATEGORIES, CATEGORY_KEYS, LANGUAGES, isCategory } from "@/lib/constants";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { photoUrl } from "@/lib/photos";

type SP = { category?: string; area?: string; language?: string; maxPrice?: string; women?: string };

export default async function CompanionsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { t, lang } = await getT();
  const maxPrice = Number(sp.maxPrice) || undefined;
  const viewer = await getCurrentUser();

  const users = await db.user.findMany({
    where: {
      role: "COMPANION",
      banned: false,
      verificationStatus: "APPROVED",
      ...(sp.women === "1" ? { gender: "FEMALE" } : {}),
      profile: { is: { available: true, ...(maxPrice ? { hourlyRate: { lte: maxPrice } } : {}) } },
    },
    include: { profile: true, reviewsReceived: { select: { stars: true } } },
    orderBy: { createdAt: "asc" },
  });

  const list = users.filter((u) => {
    const p = u.profile!;
    if (sp.category && isCategory(sp.category) && !p.categories.split(",").includes(sp.category)) return false;
    if (sp.area && !p.areas.split(",").includes(sp.area)) return false;
    if (sp.language && !p.languages.split(",").includes(sp.language)) return false;
    return true;
  });

  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">{t("browse.title")}</h1>
      <form className="card mb-6 grid gap-3 sm:grid-cols-5" method="get">
        <select name="category" defaultValue={sp.category ?? ""} aria-label="Service">
          <option value="">{t("browse.allServices")}</option>
          {CATEGORY_KEYS.map((k) => <option key={k} value={k}>{lang === "am" ? CATEGORIES[k].labelAm : CATEGORIES[k].label}</option>)}
        </select>
        <select name="area" defaultValue={sp.area ?? ""} aria-label="Area">
          <option value="">{t("browse.allAreas")}</option>
          {AREAS.map((a) => <option key={a}>{a}</option>)}
        </select>
        <select name="language" defaultValue={sp.language ?? ""} aria-label="Language">
          <option value="">{t("browse.allLanguages")}</option>
          {LANGUAGES.map((l) => <option key={l}>{l}</option>)}
        </select>
        <input name="maxPrice" type="number" min={200} step={50} placeholder={t("browse.maxPrice")} defaultValue={sp.maxPrice ?? ""} aria-label={t("browse.maxPrice")} />
        <label className="flex items-center gap-2 text-sm sm:col-span-4">
          <input type="checkbox" name="women" value="1" defaultChecked={sp.women === "1"} /> {t("browse.womenCompanions")}
        </label>
        <button className="btn btn-primary">{t("browse.apply")}</button>
      </form>
      {!viewer || viewer.verificationStatus !== "APPROVED" ? <p className="mb-4 text-sm muted">{t("profile.photoBlurred")}</p> : null}

      {list.length === 0 && <p className="muted">{t("browse.none")}</p>}
      <ul className="grid gap-4 sm:grid-cols-2">
        {list.map((u) => {
          const p = u.profile!;
          const count = u.reviewsReceived.length;
          const avg = count ? u.reviewsReceived.reduce((s, r) => s + r.stars, 0) / count : null;
          return (
            <li key={u.id}>
              <Link href={`/companions/${u.id}`} className="card block hover:border-brand" data-testid={`companion-${u.name}`}>
                <div className="flex items-center gap-4">
                  <Avatar name={u.name} hue={p.avatarHue} blurred src={photoUrl(viewer, u)} />
                  <div className="min-w-0">
                    <h2 className="text-lg font-bold">{u.name}</h2>
                    <Stars value={avg} count={count} />
                    <p className="text-sm text-brand">✓ {t("browse.verified")}{p.womenOnly ? ` · ${t("browse.womenOnly")}` : ""}</p>
                  </div>
                  <p className="ml-auto text-right font-bold">{p.hourlyRate.toLocaleString("en-US")} ETB<span className="block text-sm font-normal muted">{t("browse.perHour")}</span></p>
                </div>
                <p className="mt-3 line-clamp-2">{p.bio}</p>
                <p className="mt-2 text-sm muted">{p.categories.split(",").map((c) => (isCategory(c) ? (lang === "am" ? CATEGORIES[c].labelAm : CATEGORIES[c].label) : c)).join(" · ")}</p>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
