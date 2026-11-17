import { NextResponse } from "next/server";
import { markPaid } from "@/lib/bookings";
import { verifyChapaPayment } from "@/lib/adapters/payments";
import { db } from "@/lib/db";

// Chapa sends the customer back here after checkout. We confirm the payment with Chapa before holding it.
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const url = new URL(req.url);
  const ref = url.searchParams.get("tx_ref") ?? "";
  const booking = await db.booking.findUnique({ where: { id } });
  const back = (msg: string, kind: "notice" | "error") =>
    NextResponse.redirect(new URL(`/bookings/${id}?${kind}=${encodeURIComponent(msg)}`, req.url));
  if (!booking || !ref.startsWith(`wedaj-${id}-`)) return back("Payment could not be matched to a booking.", "error");
  if (!(await verifyChapaPayment(ref))) return back("We could not confirm the payment yet. If money left your account, contact support.", "error");
  await markPaid(id, "CHAPA", ref);
  return back("Payment received and held until your meeting ends.", "notice");
}
