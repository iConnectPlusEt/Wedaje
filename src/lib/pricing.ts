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

export function priceBooking(hourlyRate: number, hours: number): PriceBreakdown {
  if (!Number.isInteger(hours) || hours <= 0) throw new Error("hours must be a positive whole number");
  if (!Number.isFinite(hourlyRate) || hourlyRate <= 0) throw new Error("hourly rate must be positive");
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
