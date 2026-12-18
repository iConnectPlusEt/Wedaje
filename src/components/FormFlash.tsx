"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";

const TARGETS: Record<string, string> = {
  categories: '[data-testid="offer-groups"]',
  areas: '[data-error-field="areas"]',
  photo: '[data-photo-field="photo"]',
  idImage: '[data-photo-field="idImage"]',
  selfie: '[data-photo-field="selfie"]',
  idConsent: '[data-testid="id-consent"]',
  platonic: '[data-testid="platonic-agree"]',
  meetingPlace: '[data-testid="place-step"]',
  startAt: '[data-testid="time-options"]',
  guestName: '[data-testid="guest-name"]',
  guestPhone: '[data-testid="guest-phone"]',
  guestOk: '[data-testid="guest-ok"]',
};

function routeForm(path: string): HTMLFormElement | null {
  const selector = path.startsWith("/signup") ? "#signup-form"
    : path.startsWith("/verify") ? "#verify-form"
      : path.startsWith("/become-companion") ? "#companion-signup-form"
        : path.startsWith("/companions/") ? '[data-testid="booking-stepper"]'
          : path.startsWith("/messages/") ? 'form[data-analytics-form="message"]'
            : path === "/profile" ? '[data-testid="companion-edit"], form[data-analytics-form="profile"]'
              : "main form";
  return document.querySelector<HTMLFormElement>(selector);
}

export function FormFlash({ message, field, fixLabel }: { message: string; field?: string; fixLabel: string }) {
  const path = usePathname();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);

  useEffect(() => {
    let marker: HTMLDivElement | null = null;
    const timer = window.setTimeout(() => {
      if (field) window.dispatchEvent(new CustomEvent("wedaj:focus-form-field", { detail: { field } }));
      // Booking fields live on later steps, so wait for the stepper to reveal the right one.
      window.setTimeout(() => {
        const selector = field ? TARGETS[field] : undefined;
        let target = selector ? document.querySelector<HTMLElement>(selector) : null;
        if (!target && field) {
          const controls = [...document.querySelectorAll<HTMLElement>("input:not([type=hidden]),textarea,select")];
          target = controls.find((el) => el.getAttribute("name") === field || el.id === field) ?? null;
        }
        const form = target?.closest("form") as HTMLFormElement | null ?? routeForm(path);
        const submit = form?.querySelector<HTMLElement>('button[type="submit"],button:not([type])');
        if (submit?.parentElement) {
          marker = document.createElement("div");
          marker.dataset.flashAnchor = "true";
          const actions = submit.parentElement;
          const isActionRow = getComputedStyle(actions).display.includes("flex") && actions !== form;
          (isActionRow ? actions.parentElement ?? actions : actions).insertBefore(marker, isActionRow ? actions : submit);
          setAnchor(marker);
        } else setAnchor(null);
        (marker ?? form)?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 100);
    }, 60);

    return () => {
      window.clearTimeout(timer);
      marker?.remove();
    };
  }, [field, path]);

  if (!anchor) return <div role="alert" data-testid="flash" className="mb-4 rounded-xl border border-danger/40 bg-danger-soft p-3 text-sm text-danger">{message}{field && <p className="mt-1 font-semibold">{fixLabel}</p>}</div>;
  return createPortal(
    <div role="alert" data-testid="flash" className="mb-3 rounded-xl border border-danger/40 bg-danger-soft p-3 text-sm text-danger">
      <p>{message}</p>
      {field && <button type="button" className="mt-1 font-semibold underline" onClick={() => {
        let target = TARGETS[field] ? document.querySelector<HTMLElement>(TARGETS[field]) : null;
        if (!target) target = [...document.querySelectorAll<HTMLElement>("input:not([type=hidden]),textarea,select")].find((el) => el.getAttribute("name") === field || el.id === field) ?? null;
        target?.scrollIntoView({ behavior: "smooth", block: "center" });
        const focusTarget = target?.matches("input,textarea,select,button") ? target : target?.querySelector<HTMLElement>("input:not([type=hidden]),textarea,select,button");
        focusTarget?.focus({ preventScroll: true });
      }}>{fixLabel}</button>}
    </div>,
    anchor,
  );
}
