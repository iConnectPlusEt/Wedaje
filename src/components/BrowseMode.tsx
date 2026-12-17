"use client";

// Two ways to look through the same people: the default grid, or an opt-in "one at a time" view that shows one
// large profile card with Back / Next. The calm, single-focus card is borrowed from dating apps; the swipe-to-judge
// gesture and the romantic framing are deliberately NOT — this is a platonic, trust-first marketplace, so we keep
// plain Back / Next buttons and the full verified card. The grid and the cards are rendered by the server and passed
// in, so this wrapper adds no new markup for the people themselves.
import { useEffect, useState } from "react";

export function BrowseMode({ grid, slides, labels }: {
  grid: React.ReactNode;
  slides: React.ReactNode[];
  labels: { grid: string; focus: string; back: string; next: string; ofCount: string; tapOpen: string; end: string };
}) {
  const [mode, setMode] = useState<"grid" | "focus">("grid");
  const [i, setI] = useState(0);
  const total = slides.length;

  // Remember the viewer's choice between visits, but start in the grid so the server and client first render match.
  useEffect(() => {
    try {
      if (localStorage.getItem("wedaj.browseMode") === "focus") setMode("focus");
    } catch { /* private mode: just use the grid */ }
  }, []);
  const choose = (m: "grid" | "focus") => {
    setMode(m);
    if (m === "focus") setI((n) => Math.min(n, total - 1));
    try { localStorage.setItem("wedaj.browseMode", m); } catch { /* ignore */ }
  };

  const seg = (on: boolean) => `flex-1 rounded-full px-3 py-1.5 text-sm font-semibold transition ${on ? "bg-card text-ink shadow-sm" : "text-muted"}`;
  const atLast = i >= total - 1;

  return (
    <div data-testid="browse-mode">
      {total > 1 && (
        <div className="mb-2 flex gap-1 rounded-full bg-soft p-0.5 sm:mb-3 sm:p-1" role="group" aria-label={labels.focus}>
          <button type="button" className={`${seg(mode === "grid")} !py-1 text-xs sm:!py-1.5 sm:text-sm`} aria-pressed={mode === "grid"} onClick={() => choose("grid")} data-testid="view-grid" data-analytics-event="companion_grid_view">{labels.grid}</button>
          <button type="button" className={`${seg(mode === "focus")} !py-1 text-xs sm:!py-1.5 sm:text-sm`} aria-pressed={mode === "focus"} onClick={() => choose("focus")} data-testid="view-focus" data-analytics-event="companion_focus_view">{labels.focus}</button>
        </div>
      )}

      {mode === "focus" && total > 1 ? (
        <div className="space-y-3" data-testid="focus-deck">
          {slides[Math.min(i, total - 1)]}
          <p className="text-center text-xs text-muted">{labels.tapOpen}</p>
          {atLast && <p className="text-center text-sm text-muted" data-testid="focus-end">{labels.end}</p>}
          <div className="flex items-center justify-between gap-3">
            <button type="button" className="btn btn-ghost flex-1" onClick={() => setI((n) => Math.max(0, n - 1))} disabled={i === 0} data-testid="focus-back" data-analytics-event="companion_focus_back">‹ {labels.back}</button>
            <span className="shrink-0 text-sm font-semibold text-muted" data-testid="focus-counter">{labels.ofCount.replace("{n}", String(i + 1)).replace("{total}", String(total))}</span>
            <button type="button" className="btn btn-primary flex-1" onClick={() => setI((n) => Math.min(total - 1, n + 1))} disabled={atLast} data-testid="focus-next" data-analytics-event="companion_focus_next">{labels.next} ›</button>
          </div>
        </div>
      ) : (
        grid
      )}
    </div>
  );
}
