"use client";

// Booking in 5 short steps: activity, time, duration, place, confirm. Only the companion's open times are offered;
// the server checks everything again (src/lib/booking-rules.ts).
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CATEGORY_GROUPS } from "@/lib/constants";
import { googleMapsLink } from "@/lib/geo";
import { MapPicker } from "@/components/MapPicker";

export type StepperProps = {
  action: (form: FormData) => void | Promise<void>;
  companionId: string;
  companionName: string;
  lang: string;
  activities: { key: string; label: string; detail: string; minHours: number; rate?: number }[];
  starts: { value: string; day: string; dayLabel: string; label: string; ethiopian: string; maxHours: number }[];
  places: { id: string; name: string; tag: string; partner: boolean; lat?: number | null; lng?: number | null }[];
  pickedPlace?: string;
  addPlaceHref: string | null;
  areas: string[];
  rate: number;
  fees: { service: number; transport: number } | null; // null = Wedaj collects no fee (pilot)
  labels: Record<string, string>;
  previewMode?: boolean;
  continueTo?: "signup" | "verify";
  loginHref?: string;
  initial?: { category?: string; startAt?: string; hours?: number; continueDraft?: boolean };
};

const etb = (n: number) => `${n.toLocaleString("en-US")} ETB`;

export function BookingStepper(p: StepperProps) {
  const initialActivity = p.activities.some((a) => a.key === p.initial?.category) ? p.initial!.category! : p.activities[0]?.key ?? "";
  const [step, setStep] = useState(p.initial?.continueDraft ? 3 : 1);
  const [activity, setActivity] = useState(initialActivity);
  const act = p.activities.find((a) => a.key === activity);
  const activityGroups = CATEGORY_GROUPS
    .map((group) => ({
      ...group,
      activities: p.activities.filter((a) => group.items.includes(a.key as (typeof group.items)[number])),
    }))
    .filter((group) => group.activities.length > 0);
  const starts = useMemo(() => p.starts.filter((s) => s.maxHours >= (act?.minHours ?? 1)), [p.starts, act]);
  const days = useMemo(() => [...new Map(starts.map((s) => [s.day, s.dayLabel])).entries()], [starts]);
  const initialStart = starts.find((s) => s.value === p.initial?.startAt);
  const [day, setDay] = useState(initialStart?.day ?? days[0]?.[0] ?? "");
  const dayStarts = starts.filter((s) => s.day === (days.some(([d]) => d === day) ? day : days[0]?.[0]));
  const [start, setStart] = useState(initialStart?.value ?? starts[0]?.value ?? "");
  const chosen = starts.find((s) => s.value === start) ?? dayStarts[0];
  const minH = act?.minHours ?? 1;
  const maxH = Math.max(minH, chosen?.maxHours ?? minH);
  const [hours, setHours] = useState(p.initial?.hours ?? minH);
  const h = Math.min(Math.max(hours, minH), maxH);
  const [place, setPlace] = useState(p.pickedPlace && p.places.some((x) => x.id === p.pickedPlace) ? p.pickedPlace : "");
  const [placeName, setPlaceName] = useState("");
  const [placeArea, setPlaceArea] = useState(p.areas[0] ?? "");
  const [placeMap, setPlaceMap] = useState("");
  const [forGuest, setForGuest] = useState(false);
  useEffect(() => {
    const onFieldError = (event: Event) => {
      const field = (event as CustomEvent<{ field?: string }>).detail?.field;
      const targetStep = field === "startAt" ? 2 : field === "meetingPlace" ? 4 : ["platonic", "guestName", "guestPhone", "guestOk"].includes(field ?? "") ? 5 : null;
      if (targetStep) setStep(targetStep);
    };
    window.addEventListener("wedaj:focus-form-field", onFieldError);
    return () => window.removeEventListener("wedaj:focus-form-field", onFieldError);
  }, []);
  const picked = p.places.find((x) => x.id === place);
  // Either a place from the list or one they typed (agreed in messages): name and area are enough.
  const typed = !picked && placeName.trim().length >= 3 ? { name: `${placeName.trim()} (${placeArea})` } : null;
  const where = picked ?? typed;
  // Each activity can have its own price; 0 means "pay what you want" (agreed together, no fixed total).
  const rate = act?.rate ?? p.rate;
  const pwyw = rate === 0;
  const companionFee = rate * h;
  const total = companionFee + (p.fees ? p.fees.service + p.fees.transport : 0);
  const allNames = [p.labels.stepActivity, p.labels.stepTime, p.labels.stepDuration, p.labels.stepPlace, p.labels.stepConfirm];
  const names = p.previewMode ? allNames.slice(0, 3) : allNames;
  const resumePath = `/companions/${p.companionId}?${new URLSearchParams({ booking: "1", category: activity, startAt: chosen?.value ?? "", hours: String(h) }).toString()}#book`;
  const continueHref = `${p.continueTo === "verify" ? "/verify" : "/signup"}?next=${encodeURIComponent(resumePath)}`;
  const loginHref = `/login?next=${encodeURIComponent(resumePath)}`;
  const canNext = (step === 1 && !!act) || (step === 2 && !!chosen) || step === 3 || (step === 4 && !!where);

  const choice = (on: boolean) => `w-full rounded-2xl border-2 bg-white p-3 text-left ${on ? "border-brand" : "border-line"}`;

  return (
    <form action={p.action} onSubmit={p.previewMode ? (event) => event.preventDefault() : undefined} className="card space-y-4" data-testid="booking-stepper" data-analytics-form="booking">
      {!p.previewMode && <>
        <input type="hidden" name="companionId" value={p.companionId} />
        <input type="hidden" name="category" value={activity} />
        <input type="hidden" name="startAt" value={chosen?.value ?? ""} />
        <input type="hidden" name="hours" value={h} />
        <input type="hidden" name="venueId" value={picked ? place : ""} />
        <input type="hidden" name="placeName" value={picked ? "" : placeName} />
        <input type="hidden" name="placeArea" value={picked ? "" : placeArea} />
        <input type="hidden" name="placeMap" value={picked ? "" : placeMap} />
      </>}

      <div>
        <p className="text-sm muted" data-testid="step-label">{p.labels.step} {step} / 5 · {names[step - 1]}</p>
        <div aria-hidden="true" className="mt-2 grid grid-cols-5 gap-1">
          {names.map((n, i) => <span key={n} className={`h-1 rounded ${i < step ? "bg-brand" : "bg-line"}`} />)}
        </div>
      </div>

      {step === 1 && (
        <div className="space-y-2">
          <h3 className="text-lg font-bold">{p.labels.whatToDo}</h3>
          <p className="text-sm muted">{p.labels.activityHelp}</p>
          {activityGroups.map((group) => (
            <details key={group.key} open={group.activities.some((a) => a.key === activity)} className="rounded-2xl border border-line bg-white px-3">
              <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-3 py-2 font-semibold">
                <span>{p.lang === "am" ? group.labelAm : group.label}</span>
                <span className="rounded-full bg-soft px-2.5 py-1 text-xs font-medium text-muted">{group.activities.length}</span>
              </summary>
              <div className="grid gap-2 pb-3 sm:grid-cols-2">
          {group.activities.map((a) => (
                  <button key={a.key} type="button" aria-pressed={a.key === activity} className={choice(a.key === activity)} data-analytics-event={`activity_${a.key.toLowerCase()}`} onClick={() => { setActivity(a.key); setHours(a.minHours); }}>
                    <strong className="block">{a.label}</strong>
                    <span className="text-sm muted">{a.detail} · {a.minHours}+ h</span>
                  </button>
                ))}
              </div>
            </details>
          ))}
        </div>
      )}

      {step === 2 && (
        <div className="space-y-2">
          <h3 className="text-lg font-bold">{p.labels.when} {p.companionName}</h3>
          {starts.length === 0 ? (
            <p className="muted" data-testid="no-times">{p.labels.noTimes}</p>
          ) : (
            <>
            <div className="flex gap-2 overflow-x-auto pb-1" data-testid="day-options">
              {days.map(([d, label]) => (
                <button key={d} type="button" data-day={d} data-analytics-event="booking_day" className={`shrink-0 rounded-full border-2 px-3 py-2 text-sm ${d === (dayStarts[0]?.day ?? "") ? "border-brand bg-brand text-white" : "border-line bg-white"}`}
                  onClick={() => { setDay(d); const first = starts.find((s) => s.day === d); if (first) setStart(first.value); }}>{label}</button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2" data-testid="time-options" data-error-field="startAt">
              {dayStarts.map((s) => (
                <button key={s.value} type="button" className={choice(s.value === chosen?.value)} onClick={() => setStart(s.value)} data-value={s.value} data-analytics-event="booking_time_choice">
                  <strong className="block text-sm">{s.label}</strong>
                  <span className="text-xs muted">{s.ethiopian}</span>
                </button>
              ))}
            </div>
            </>
          )}
          <p className="text-xs muted">{p.labels.clockNote}</p>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-3">
          <h3 className="text-lg font-bold">{p.labels.howLong}</h3>
          <div className="flex items-center justify-center gap-5">
            <button type="button" aria-label={p.labels.shorter} className="h-12 w-12 rounded-full border border-line text-xl" onClick={() => setHours(Math.max(minH, h - 1))} data-analytics-event="booking_hour_decrease">−</button>
            <strong className="min-w-24 text-center text-xl" data-testid="hours-value">{h} h</strong>
            <button type="button" aria-label={p.labels.longer} className="h-12 w-12 rounded-full border border-line text-xl" onClick={() => setHours(Math.min(maxH, h + 1))} data-analytics-event="booking_hour_increase">+</button>
          </div>
          <p className="text-center text-sm muted">{p.labels.minMax.replace("{min}", String(minH)).replace("{max}", String(maxH))}</p>
          {p.previewMode && chosen && (
            <div className="space-y-2 rounded-2xl bg-soft p-3 text-sm" data-testid="booking-preview-summary">
              <p><strong>{act?.label}</strong> · {p.companionName}</p>
              <p>{chosen.dayLabel} · {chosen.label} ({chosen.ethiopian}) · {h} h</p>
              {pwyw ? (
                <p className="flex justify-between border-t border-line pt-2 text-base font-bold" data-testid="booking-total"><span>{p.labels.total}</span><span>{p.labels.pwyw}</span></p>
              ) : (
                <>
                  <p className="flex justify-between border-t border-line pt-2"><span>{etb(rate)} × {h} h</span><span>{etb(companionFee)}</span></p>
                  {p.fees && <p className="flex justify-between muted"><span>{p.labels.fees}</span><span>{etb(p.fees.service + p.fees.transport)}</span></p>}
                  <p className="flex justify-between text-base font-bold" data-testid="booking-total"><span>{p.labels.total}</span><span>{etb(total)}</span></p>
                </>
              )}
              <p className="border-t border-line pt-2 text-xs muted">{p.labels.previewPlace}</p>
            </div>
          )}
        </div>
      )}

      {step === 4 && (
        <div className="space-y-3" data-testid="place-step">
          <h3 className="text-lg font-bold">{p.labels.where}</h3>
          <p className="text-sm text-muted">{p.labels.placeHelp}</p>
          <label className="block text-sm font-semibold">{p.labels.placeName}
            <input type="text" value={placeName} maxLength={80} placeholder="Tomoca, Kaldi's, National Museum…" className="mt-1"
              onChange={(e) => { setPlaceName(e.target.value); setPlace(""); }} data-testid="place-name" />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block text-sm font-semibold">{p.labels.placeArea}
              <select value={placeArea} onChange={(e) => { setPlaceArea(e.target.value); setPlace(""); }} className="mt-1" data-testid="place-area">
                {p.areas.map((a) => <option key={a}>{a}</option>)}
              </select>
            </label>
          </div>
          <a
            className="btn btn-secondary w-full"
            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${placeName.trim() || picked?.name || "public meeting places"}, ${placeArea}, Addis Ababa, Ethiopia`)}`}
            target="_blank"
            rel="noreferrer"
            data-testid="google-maps-search"
            data-analytics-event="booking_google_maps"
          >
            {p.labels.searchGoogleMaps}
          </a>
          <p className="text-xs muted">{p.labels.googleMapsHelp}</p>
          {p.places.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium text-muted">{p.labels.orPick}</p>
              <div className="flex flex-wrap gap-2">
                {p.places.map((x) => (
                  <button key={x.id} type="button" onClick={() => { setPlace(x.id); setPlaceName(""); setPlaceMap(""); }} data-testid="place-option" data-analytics-event="booking_place_pick"
                    className={`rounded-full border px-3 py-1.5 text-sm ${x.id === place ? "border-brand bg-brand-soft text-brand-dark" : "border-line bg-white"}`}>
                    {x.name}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="space-y-2 rounded-2xl border border-line p-3" data-testid="meeting-place-map">
            <h4 className="font-semibold">{p.labels.chooseOnMap}</h4>
            <p className="text-sm muted">{p.labels.mapHelp}</p>
            <MapPicker
              key={picked?.id ?? "custom-place"}
              places={p.places.flatMap((x) => x.lat != null && x.lng != null ? [{ id: x.id, name: x.name, lat: x.lat, lng: x.lng, partner: x.partner }] : [])}
              initial={picked?.lat != null && picked?.lng != null ? { lat: picked.lat, lng: picked.lng } : null}
              onPick={(point) => { setPlace(""); setPlaceMap(googleMapsLink(point)); }}
              onMapLinkChange={setPlaceMap}
              labels={{
                search: p.labels.mapSearch,
                searchButton: p.labels.searchButton,
                noResults: p.labels.mapNoResults,
                tapHint: p.labels.mapTapHint,
                picked: p.labels.mapPicked,
                googleLink: p.labels.placeMap,
                useLink: p.labels.useMapLink,
                badLink: p.labels.badMapsLink,
                myLocation: p.labels.myLocation,
              }}
            />
          </div>
          <p className="rounded-xl bg-soft p-3 text-xs">{p.labels.publicOnly}</p>
        </div>
      )}

      {step === 5 && chosen && where && (
        <div className="space-y-3">
          <h3 className="text-lg font-bold">{p.labels.check}</h3>
          <div className="space-y-1 rounded-2xl bg-soft p-3 text-sm" data-testid="booking-review">
            <p><strong>{act?.label}</strong> · {p.companionName}</p>
            <p>{chosen.label} ({chosen.ethiopian}) · {h} h</p>
            <p>{where.name}</p>
            {pwyw ? (
              <p className="flex justify-between border-t border-line pt-2 text-base font-bold" data-testid="booking-total"><span>{p.labels.total}</span><span>{p.labels.pwyw}</span></p>
            ) : (
              <>
                <p className="flex justify-between border-t border-line pt-2"><span>{etb(rate)} × {h} h</span><span>{etb(companionFee)}</span></p>
                {p.fees && <p className="flex justify-between muted"><span>{p.labels.fees}</span><span>{etb(p.fees.service + p.fees.transport)}</span></p>}
                <p className="flex justify-between text-base font-bold" data-testid="booking-total"><span>{p.labels.total}</span><span>{etb(total)}</span></p>
              </>
            )}
          </div>
          <p className="text-sm">{p.fees ? p.labels.policyPaid : p.labels.policyPilot}</p>
          <details className="text-sm" data-testid="note-details">
            <summary className="cursor-pointer font-medium text-muted">{p.labels.note}</summary>
            <textarea name="note" maxLength={500} aria-label={p.labels.note} className="mt-2 w-full" />
          </details>
          <div className="rounded-2xl border border-line p-3" data-testid="for-guest">
            <label className="flex items-start gap-2 text-sm font-semibold">
              <input type="checkbox" name="forGuest" checked={forGuest} onChange={(e) => setForGuest(e.target.checked)} className="mt-0.5 h-5 w-5" data-testid="for-guest-toggle" />
              <span>{p.labels.forSomeone}</span>
            </label>
            {forGuest && (
              <div className="mt-3 space-y-2">
                <p className="text-xs muted">{p.labels.forSomeoneHelp}</p>
                <label className="block text-sm">{p.labels.guestName}
                  <input name="guestName" required minLength={2} maxLength={40} autoComplete="off" className="mt-1" data-testid="guest-name" />
                </label>
                <label className="block text-sm">{p.labels.guestPhone}
                  <input name="guestPhone" type="tel" inputMode="tel" required placeholder="09…" autoComplete="off" className="mt-1" data-testid="guest-phone" />
                </label>
                <label className="flex items-start gap-2 text-sm">
                  <input type="checkbox" name="guestOk" required className="mt-1 h-5 w-5" data-testid="guest-ok" />
                  <span>{p.labels.guestAgree}</span>
                </label>
              </div>
            )}
          </div>
          <label className="flex items-start gap-2 text-sm" data-testid="platonic-agree">
            <input type="checkbox" name="platonic" required className="mt-1 h-5 w-5" />
            <span>{p.labels.platonic}</span>
          </label>
        </div>
      )}

      <div className="flex gap-2">
        {step > 1 && <button type="button" className="btn btn-ghost" data-analytics-event="booking_back" onClick={() => setStep(step - 1)}>{p.labels.back}</button>}
        {step < names.length ? (
          <button type="button" className="btn btn-primary flex-1" disabled={!canNext} onClick={() => setStep(step + 1)} data-testid="step-next" data-analytics-event="booking_next">{p.labels.next}</button>
        ) : p.previewMode ? (
          <div className="flex-1 space-y-2">
            <Link href={continueHref} className="btn btn-primary w-full" data-testid="booking-preview-continue" data-analytics-event="booking_preview_continue">
              {p.continueTo === "verify" ? p.labels.continueVerify : p.labels.continueSignup}
            </Link>
            <p className="text-xs muted">{p.continueTo === "verify" ? p.labels.previewVerifyNote : p.labels.previewSignupNote}</p>
            {p.loginHref && <Link href={loginHref} className="block text-center text-sm text-brand underline" data-testid="booking-preview-login" data-analytics-event="booking_preview_login">{p.labels.loginLabel}</Link>}
          </div>
        ) : (
          <button className="btn btn-primary flex-1" data-analytics-event="booking_submit">{p.labels.send}</button>
        )}
      </div>
    </form>
  );
}
