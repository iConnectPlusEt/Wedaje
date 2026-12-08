"use client";

// The photo on a person's card. If it fails to load, or turns out to be blank (all black, one flat colour),
// the card shows the person's initial instead of an empty black square.
import { useEffect, useRef, useState } from "react";
import { imageLooksBlank } from "@/lib/photo-check";

export function TilePhoto({ src, name, tint }: { src: string; name: string; tint: React.CSSProperties }) {
  const img = useRef<HTMLImageElement>(null);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  // A photo that finished loading before React attached its handlers is checked here.
  useEffect(() => {
    const el = img.current;
    if (el?.complete) {
      if (el.naturalWidth === 0) setFailed(true);
      else if (imageLooksBlank(el)) setFailed(true);
      else setLoaded(true);
    }
  }, [src]);

  if (failed) {
    return (
      <div aria-hidden="true" className="flex h-full w-full items-center justify-center font-display text-6xl font-extrabold" style={tint} data-testid="avatar-fallback">
        {name.slice(0, 1).toUpperCase()}
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- private, access-checked image
    <img ref={img} src={src} alt={`Photo of ${name}`} className="tile-photo h-full w-full object-cover" data-testid="avatar-photo" data-loaded={loaded || undefined} loading="lazy"
      onError={() => setFailed(true)}
      onLoad={(e) => { if (imageLooksBlank(e.currentTarget)) setFailed(true); else setLoaded(true); }} />
  );
}
