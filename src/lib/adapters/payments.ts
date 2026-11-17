// Payments. MOCK by default: the customer's money is marked as held immediately.
// With CHAPA_SECRET_KEY set (use a Chapa *test* key first), customers are sent to Chapa's checkout.
// Chapa API: https://developer.chapa.co

export type PaymentStart =
  | { provider: "MOCK"; ref: string }
  | { provider: "CHAPA"; ref: string; checkoutUrl: string };

export function paymentProvider(): "MOCK" | "CHAPA" {
  return process.env.CHAPA_SECRET_KEY ? "CHAPA" : "MOCK";
}

export async function startPayment(input: {
  bookingId: string;
  amountEtb: number;
  firstName: string;
  email?: string | null;
  phone?: string | null;
  returnUrl: string;
}): Promise<PaymentStart> {
  const ref = `wedaj-${input.bookingId}-${Date.now()}`;
  if (paymentProvider() === "MOCK") return { provider: "MOCK", ref };

  const res = await fetch("https://api.chapa.co/v1/transaction/initialize", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.CHAPA_SECRET_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      amount: String(input.amountEtb),
      currency: "ETB",
      email: input.email ?? undefined,
      phone_number: input.phone ?? undefined,
      first_name: input.firstName,
      tx_ref: ref,
      return_url: `${input.returnUrl}?tx_ref=${encodeURIComponent(ref)}`,
      customization: { title: "Wedaj booking", description: "Held until your meeting ends" },
    }),
  });
  const body = (await res.json()) as { status?: string; data?: { checkout_url?: string }; message?: string };
  if (!res.ok || body.status !== "success" || !body.data?.checkout_url) {
    throw new Error(`Chapa could not start the payment: ${body.message ?? res.status}`);
  }
  return { provider: "CHAPA", ref, checkoutUrl: body.data.checkout_url };
}

export async function verifyChapaPayment(ref: string): Promise<boolean> {
  if (!process.env.CHAPA_SECRET_KEY) return false;
  const res = await fetch(`https://api.chapa.co/v1/transaction/verify/${encodeURIComponent(ref)}`, {
    headers: { Authorization: `Bearer ${process.env.CHAPA_SECRET_KEY}` },
  });
  if (!res.ok) return false;
  const body = (await res.json()) as { status?: string; data?: { status?: string } };
  return body.status === "success" && body.data?.status === "success";
}
