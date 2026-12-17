import { db } from "@/lib/db";

/** Delete behavioral events after 90 days; the scheduled task checks at most once a day. */
export async function purgeOldProductEvents(now = new Date()): Promise<number> {
  const key = "productAnalytics.lastPurge";
  const previous = await db.appSetting.findUnique({ where: { key }, select: { value: true } });
  const last = previous ? Date.parse(previous.value) : 0;
  if (Number.isFinite(last) && now.getTime() - last < 24 * 60 * 60_000) return 0;

  const cutoff = new Date(now.getTime() - 90 * 24 * 60 * 60_000);
  const result = await db.productEvent.deleteMany({ where: { createdAt: { lt: cutoff } } });
  await db.appSetting.upsert({ where: { key }, create: { key, value: now.toISOString() }, update: { value: now.toISOString() } });
  return result.count;
}
