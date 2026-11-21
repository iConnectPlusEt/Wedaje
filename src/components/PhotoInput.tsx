"use client";

// A photo field that works with phone cameras: the picked photo is shrunk to a JPEG of about 1600 px
// (usually 200–500 KB) in the browser before the form is sent, so big camera photos and HEIC files upload fine.
// If the browser can't shrink it, the original file is sent and the server checks it.
import { useEffect, useRef, useState } from "react";

const MAX_SIDE = 1600;

async function shrink(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file).catch(async () => {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  });
  const w = "naturalWidth" in bitmap ? bitmap.naturalWidth : bitmap.width;
  const h = "naturalHeight" in bitmap ? bitmap.naturalHeight : bitmap.height;
  const scale = Math.min(1, MAX_SIDE / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.82));
  if (!blob) throw new Error("could not shrink");
  return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
}

const DEFAULT_TEXTS = { ready: "Getting your photo ready…", done: "Done. Tap to change.", tap: "Tap to take or choose a photo" };

/** Profile photos (never ID photos) can be kept in this tab, so an error on the form doesn't lose the picked photo. */
const photoKey = (name: string) => `wedaj-photo:${location.pathname}:${name}`;

export function PhotoInput({ name, label, hint, capture, required = true, testId, texts = DEFAULT_TEXTS, remember = false }: {
  name: string;
  label: string;
  hint?: string;
  capture?: "user" | "environment";
  required?: boolean;
  testId?: string;
  texts?: { ready: string; done: string; tap: string };
  remember?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!remember) return;
    const el = input.current;
    try {
      const saved = sessionStorage.getItem(photoKey(name));
      if (!el || !saved || el.files?.length) return;
      void fetch(saved).then((r) => r.blob()).then((blob) => {
        const dt = new DataTransfer();
        dt.items.add(new File([blob], "photo.jpg", { type: "image/jpeg" }));
        el.files = dt.files;
        setPreview(saved);
      }).catch(() => {});
    } catch { /* storage blocked */ }
  }, [name, remember]);

  async function onChange() {
    const el = input.current;
    const file = el?.files?.[0];
    if (!el || !file) return setPreview(null);
    setBusy(true);
    el.setCustomValidity(texts.ready); // the form can't be sent until the photo is ready
    try {
      const small = await shrink(file);
      const dt = new DataTransfer();
      dt.items.add(small);
      el.files = dt.files;
      setPreview(URL.createObjectURL(small));
      if (remember) {
        const reader = new FileReader();
        reader.onload = () => { try { sessionStorage.setItem(photoKey(name), String(reader.result)); } catch { /* too big or blocked */ } };
        reader.readAsDataURL(small);
      }
    } catch {
      setPreview(null); // keep the original file; the server checks type and size
    } finally {
      el.setCustomValidity("");
      setBusy(false);
    }
  }

  return (
    <div className="field">
      <label htmlFor={name} className="flex cursor-pointer items-center gap-3 rounded-2xl border-2 border-dashed border-line bg-white p-3">
        <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-soft text-2xl" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {preview ? <img src={preview} alt="" className="h-full w-full object-cover" /> : "📷"}
        </span>
        <span>
          <strong className="block">{label}</strong>
          <span className="text-sm muted">{busy ? texts.ready : preview ? texts.done : hint ?? texts.tap}</span>
        </span>
      </label>
      <input ref={input} id={name} name={name} type="file" accept="image/*" capture={capture} required={required}
        onChange={onChange} className="sr-only" data-testid={testId} />
    </div>
  );
}
