// Pricing from the business plan: 20% commission on the companion fee,
// a flat customer service fee and a flat transport fee that goes to the companion.

export const COMMISSION_RATE = 0.2;
export const SERVICE_FEE_ETB = 50;
export const TRANSPORT_FEE_ETB = 200;

export type PriceBreakdown = {
  companionFee: number; // hours x hourly rate
  serviceFee: number;
  transportFee: number;
  total: number; // what the customer pays
  platformFee: number; // what the platform keeps (before payment-provider fees)
  payout: number; // what the companion receives
};

/** Local friends set their own price: any whole number in this range (only guards against typos). */
export const MIN_RATE = 50;
export const MAX_RATE = 100_000;
export const validRate = (n: number) => Number.isInteger(n) && n >= MIN_RATE && n <= MAX_RATE;

/** {"COFFEE":300,"EVENT":0} → map. Bad or missing JSON gives an empty map. 0 means "pay what you want". */
export function parseActivityPrices(json: string | null | undefined): Record<string, number> {
  if (!json) return {};
  try {
    const raw = JSON.parse(json) as Record<string, unknown>;
    return Object.fromEntries(Object.entries(raw).filter(([, v]) => typeof v === "number" && (v === 0 || validRate(v)))) as Record<string, number>;
  } catch {
    return {};
  }
}

/** The hourly price for one activity: its own price if set, otherwise the main price. 0 = pay what you want. */
export function priceFor(profile: { hourlyRate: number; activityPrices?: string | null }, category: string): number {
  const own = parseActivityPrices(profile.activityPrices)[category];
  return own ?? profile.hourlyRate;
}

/** "Pay what you want" (rate 0) books with no fixed price, so no companion fee and no Wedaj fee. */
export function priceBooking(hourlyRate: number, hours: number): PriceBreakdown {
  if (!Number.isInteger(hours) || hours <= 0) throw new Error("hours must be a positive whole number");
  if (!Number.isFinite(hourlyRate) || hourlyRate < 0) throw new Error("hourly rate must not be negative");
  const companionFee = Math.round(hourlyRate * hours);
  const commission = Math.round(companionFee * COMMISSION_RATE);
  const serviceFee = SERVICE_FEE_ETB;
  const transportFee = TRANSPORT_FEE_ETB;
  return {
    companionFee,
    serviceFee,
    transportFee,
    total: companionFee + serviceFee + transportFee,
    platformFee: commission + serviceFee,
    payout: companionFee - commission + transportFee,
  };
}

/** "600 ETB" in English, "600 ብር" in Amharic. */
export function formatEtb(n: number, lang = "en"): string {
  return `${n.toLocaleString("en-US")} ${lang === "am" ? "ብር" : "ETB"}`;
}
