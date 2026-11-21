import { appIcon } from "@/lib/app-icon";

// /icons/192, /icons/512, and /icons/maskable-512 (extra padding for Android's round crop).
export async function GET(_req: Request, ctx: { params: Promise<{ size: string }> }) {
  const { size } = await ctx.params;
  const m = /^(maskable-)?(192|512)$/.exec(size);
  if (!m) return new Response("Not found", { status: 404 });
  const res = appIcon(Number(m[2]), !!m[1]);
  res.headers.set("Cache-Control", "public, max-age=604800");
  return res;
}
