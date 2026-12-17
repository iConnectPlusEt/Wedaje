"use client";

// Password field with a Show button, so people can check what they typed on a phone keyboard.
import { useState } from "react";

export function PasswordInput({ id, name, label, show, autoComplete, minLength = 8, maxLength }: { id: string; name: string; label: string; show: string; autoComplete: string; minLength?: number; maxLength?: number }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="field">
      <label className="label" htmlFor={id}>{label}</label>
      <div className="relative">
        <input id={id} name={name} type={visible ? "text" : "password"} required minLength={minLength} maxLength={maxLength} autoComplete={autoComplete} className="!pr-20" />
        <button type="button" onClick={() => setVisible(!visible)} className="absolute inset-y-0 right-2 my-auto h-9 rounded-full px-3 text-sm text-brand" aria-pressed={visible} data-analytics-event="password_reveal">
          {show}
        </button>
      </div>
    </div>
  );
}
