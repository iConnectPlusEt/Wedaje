"use client";

// Put inside a <form>. It:
// 1. checks the form in the browser before it is sent (same rules as the server), so a mistake
//    never throws away the photo and everything typed;
// 2. keeps a draft of the typed fields, and puts it back if the server still sends the page back with an error;
// 3. turns the submit button into "Saving…" while the (sometimes slow) save runs.
import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { checkMessage } from "@/lib/contact-filter";
import { bioProblem, birthYearProblem, nameProblem } from "@/lib/profile-rules";

type Field = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

const TEXT_FIELDS = ["name", "bio", "headline", "occupation", "personality", "interests", "favoriteSpots", "idealMeetup"];

function fields(form: HTMLFormElement): Field[] {
  return Array.from(form.elements).filter(
    (e): e is Field => (e instanceof HTMLInputElement || e instanceof HTMLTextAreaElement || e instanceof HTMLSelectElement) && !!e.name && !e.name.startsWith("$"),
  );
}

function problems(form: HTMLFormElement): string[] {
  const out: string[] = [];
  const value = (n: string) => {
    const el = form.querySelector<Field>(`[name="${n}"]`);
    return el ? el.value.trim() : null;
  };
  const anyChecked = (n: string) => Array.from(form.querySelectorAll<HTMLInputElement>(`input[name="${n}"]`)).some((i) => i.checked);
  const has = (n: string) => !!form.querySelector(`[name="${n}"]`);

  const name = value("name");
  if (name !== null) { const p = nameProblem(name); if (p) out.push(p); }
  const bio = value("bio");
  if (bio !== null) { const p = bioProblem(bio); if (p) out.push(p); }
  if (has("categories") && !anyChecked("categories")) out.push("Pick at least one thing you offer.");
  if (has("areas") && !anyChecked("areas")) out.push("Pick your area.");
  const year = value("birthYear");
  if (year !== null) { const p = birthYearProblem(year); if (p) out.push(p); }
  const text = TEXT_FIELDS.map(value).filter(Boolean).join("\n");
  const check = checkMessage(text);
  if (check.blocked) out.push(`Please remove the ${check.reasons[0]}. Contact details stay private until you meet through Wedaj.`);
  return out;
}

export function FormGuard({ draftKey }: { draftKey: string }) {
  const anchor = useRef<HTMLSpanElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [errors, setErrors] = useState<string[]>([]);

  useEffect(() => {
    const form = anchor.current?.closest("form");
    if (!form) return;
    const key = `wedaj-draft:${draftKey}`;
    const cameBackWithError = new URLSearchParams(window.location.search).has("error");

    // Put the draft back after a server error; otherwise start clean.
    try {
      const saved = cameBackWithError ? sessionStorage.getItem(key) : null;
      if (saved) {
        const data = JSON.parse(saved) as Record<string, string[]>;
        for (const el of fields(form)) {
          if (el.type === "file" || el.type === "hidden" || !(el.name in data)) continue;
          if (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio")) el.checked = data[el.name].includes(el.value);
          else el.value = data[el.name][0] ?? "";
        }
      } else sessionStorage.removeItem(key);
    } catch { /* storage can be off; the form still works */ }

    const save = () => {
      const data: Record<string, string[]> = {};
      for (const el of fields(form)) {
        if (el.type === "file" || el.type === "hidden" || el.type === "password") continue;
        data[el.name] ??= [];
        if (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio")) { if (el.checked) data[el.name].push(el.value); }
        else data[el.name].push(el.value);
      }
      try { sessionStorage.setItem(key, JSON.stringify(data)); } catch { /* ignore */ }
    };

    const onSubmit = (e: SubmitEvent) => {
      const found = problems(form);
      save();
      setErrors(found);
      if (found.length) {
        // Stop here so nothing is lost; React never sees the submit.
        e.preventDefault();
        e.stopImmediatePropagation();
        e.stopPropagation();
        requestAnimationFrame(() => box.current?.scrollIntoView({ behavior: "smooth", block: "center" }));
      }
    };
    form.addEventListener("input", save);
    form.addEventListener("change", save);
    form.addEventListener("submit", onSubmit, true);
    return () => {
      form.removeEventListener("input", save);
      form.removeEventListener("change", save);
      form.removeEventListener("submit", onSubmit, true);
    };
  }, [draftKey]);

  return (
    <>
      <span ref={anchor} hidden />
      <div ref={box} aria-live="assertive">
        {errors.length > 0 && (
          <div role="alert" className="mb-4 rounded-xl border border-danger/40 bg-red-50 p-3 text-danger" data-testid="form-guard-errors">
            <ul className="list-disc space-y-1 pl-5">{errors.map((e) => <li key={e}>{e}</li>)}</ul>
          </div>
        )}
      </div>
    </>
  );
}

/** Submit button that says it's working while the form is being sent. */
export function SubmitButton({ children, pendingText, className = "btn btn-primary w-full" }: { children: React.ReactNode; pendingText: string; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button className={className} disabled={pending} aria-busy={pending}>
      {pending ? <><span className="mr-2 inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent align-[-2px]" aria-hidden />{pendingText}</> : children}
    </button>
  );
}
