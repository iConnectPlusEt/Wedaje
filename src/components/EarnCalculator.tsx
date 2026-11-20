"use client";

// "How much could you earn?": price per hour × hours a week, after the 10% Wedaj fee, for a month (4.3 weeks).
import { useState } from "react";

export function EarnCalculator({ rate: feeRate, labels }: { rate: number; labels: { title: string; rate: string; hours: string; perMonth: string; note: string } }) {
  const [price, setPrice] = useState(500);
  const [hours, setHours] = useState(6);
  const monthly = Math.round(price * hours * 4.3 * (1 - feeRate) / 50) * 50;
  return (
    <section className="card space-y-4 border-brand bg-brand-soft" data-testid="earn-calculator">
      <h2 className="text-xl font-bold">{labels.title}</h2>
      <label className="block">
        <span className="flex justify-between text-sm font-semibold"><span>{labels.rate}</span><span data-testid="calc-rate">{price.toLocaleString("en-US")}</span></span>
        <input type="range" min={200} max={2000} step={50} value={price} onChange={(e) => setPrice(Number(e.target.value))} className="mt-2 w-full accent-[#0f766e]" aria-label={labels.rate} />
      </label>
      <label className="block">
        <span className="flex justify-between text-sm font-semibold"><span>{labels.hours}</span><span data-testid="calc-hours">{hours}</span></span>
        <input type="range" min={1} max={30} step={1} value={hours} onChange={(e) => setHours(Number(e.target.value))} className="mt-2 w-full accent-[#0f766e]" aria-label={labels.hours} />
      </label>
      <p className="text-center">
        <strong className="block text-3xl font-extrabold text-brand-dark" data-testid="calc-result">{monthly.toLocaleString("en-US")} ETB</strong>
        <span className="text-sm">{labels.perMonth}</span>
      </p>
      <p className="text-xs muted">{labels.note}</p>
    </section>
  );
}
