"use client";

// Keeps what someone typed in a form if the page reloads with an error (or the connection drops).
// Text, choices and ticks are saved to this browser tab only (sessionStorage) and put back for up to 30 minutes.
// Passwords and files are never saved.
import { useEffect, useState } from "react";

const MAX_AGE_MS = 30 * 60_000;
type Draft = { at: number; values: Record<string, string | string[]> };

function fields(form: HTMLFormElement) {
  return Array.from(form.elements).filter(
    (el): el is HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement =>
      (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) &&
      !!el.name && !(el instanceof HTMLInputElement && ["password", "file", "hidden", "submit"].includes(el.type)),
  );
}

export function DraftSaver({ formId, resumeMessage }: { formId: string; resumeMessage?: string }) {
  const [restored, setRestored] = useState(false);
  useEffect(() => {
    const form = document.getElementById(formId);
    if (!(form instanceof HTMLFormElement)) return;
    const key = `wedaj-draft:${location.pathname}:${formId}`;

    try {
      const raw = sessionStorage.getItem(key);
      const draft = raw ? (JSON.parse(raw) as Draft) : null;
      if (draft && Date.now() - draft.at < MAX_AGE_MS) {
        for (const el of fields(form)) {
          const v = draft.values[el.name];
          if (v === undefined) continue;
          if (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio")) {
            el.checked = Array.isArray(v) ? v.includes(el.value) : v === el.value;
          } else if (typeof v === "string") {
            el.value = v;
          }
        }
        setRestored(true);
      }
    } catch { /* storage blocked: the form simply starts empty */ }

    const save = () => {
      const values: Draft["values"] = {};
      for (const el of fields(form)) {
        if (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio")) {
          const list = (values[el.name] as string[] | undefined) ?? [];
          if (el.checked) list.push(el.value);
          values[el.name] = list;
        } else {
          values[el.name] = el.value;
        }
      }
      try { sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), values })); } catch { /* ignore */ }
    };
    form.addEventListener("input", save);
    form.addEventListener("change", save);
    return () => {
      form.removeEventListener("input", save);
      form.removeEventListener("change", save);
    };
  }, [formId]);
  return restored && resumeMessage ? <p className="mb-3 rounded-xl border border-brand/20 bg-brand-soft px-3 py-2 text-sm text-brand-dark" role="status">{resumeMessage}</p> : null;
}
