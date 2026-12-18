// Safety team: connect the Wedaj Telegram bot, see who gets alerts, send a test alert.
import Link from "next/link";
import { removeFcmAction, removeTelegramBotAction, saveFcmAction, saveTelegramBotAction, testAlertAction } from "@/app/actions/notify";
import { NotificationSettings } from "@/components/NotificationSettings";
import { getT } from "@/i18n";
import { requireAdmin } from "@/lib/auth";
import { safetyTeam } from "@/lib/notify";
import { getSetting, telegramBot } from "@/lib/settings";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata = { title: "Telegram alerts | Wedaj" };

export default async function TelegramAdminPage() {
  const me = await requireAdmin();
  const { t } = await getT();
  const bot = await telegramBot();
  const fcmOn = Boolean(await getSetting("push.fcm"));
  const nativeCount = await db.nativePushToken.count();
  const team = await safetyTeam();
  const pushCounts = await db.pushSubscription.groupBy({ by: ["userId"], where: { userId: { in: team.map((u) => u.id) } }, _count: true });
  const people = await db.user.count({ where: { telegramChatId: { not: null } } });
  const step = "flex gap-3";
  const n = "flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-bold text-white";

  return (
    <div className="mx-auto max-w-xl space-y-5" data-testid="telegram-admin">
      <Link href="/admin" className="text-sm text-brand">‹ Safety team dashboard</Link>
      <h1 className="text-2xl font-bold">Safety alerts on Telegram</h1>

      {!bot ? (
        <section className="card space-y-4">
          <p>When someone presses SOS or &quot;I need to leave&quot;, or misses a check-in, the safety team gets a Telegram message straight away, with the place, phone numbers and the last location. People can also get their bookings and messages there.</p>
          <ol className="space-y-3 text-sm">
            <li className={step}><span className={n}>1</span><span>In Telegram, open <a className="font-semibold text-brand underline" href="https://t.me/BotFather" target="_blank" rel="noreferrer">@BotFather</a> and send <code>/newbot</code>.</span></li>
            <li className={step}><span className={n}>2</span><span>Name it, for example <em>Wedaj Alerts</em>, and give it a username that ends in <code>bot</code>, for example <em>WedajAlertsBot</em>.</span></li>
            <li className={step}><span className={n}>3</span><span>BotFather sends you a token like <code>123456789:AAE…</code>. Copy it and paste it here. It is stored encrypted and never shown again.</span></li>
          </ol>
          <form action={saveTelegramBotAction} className="space-y-2">
            <label htmlFor="token" className="font-semibold">Bot token</label>
            <input id="token" name="token" type="password" autoComplete="off" required placeholder="123456789:AAE…" data-testid="bot-token" />
            <button className="btn btn-primary w-full" data-testid="bot-save">Connect the bot</button>
          </form>
        </section>
      ) : (
        <>
          <section className="card space-y-2" data-testid="bot-connected">
            <p className="font-semibold text-brand">✓ Connected: <a className="underline" href={`https://t.me/${bot.username}`} target="_blank" rel="noreferrer">@{bot.username}</a></p>
            <p className="text-sm muted">{people} {people === 1 ? "person gets" : "people get"} Wedaj alerts on Telegram.</p>
            <p className="text-sm">Safety group: {bot.safetyChatId ? <strong>connected ✓</strong> : <>not set. Optional: <a className="text-brand underline" href={`https://t.me/${bot.username}?startgroup=safety`} target="_blank" rel="noreferrer" data-testid="bot-group-link">add the bot to your safety-team group</a> (connect your own Telegram below first).</>}</p>
          </section>

          <NotificationSettings user={me} t={t} back="/admin/telegram" safety />

          <section className="card space-y-3">
            <h2 className="text-lg font-bold">Who gets safety alerts</h2>
            <ul className="space-y-1 text-sm" data-testid="team-list">
              {team.map((u) => {
                const push = pushCounts.find((c) => c.userId === u.id)?._count ?? 0;
                return (
                  <li key={u.id} className="flex justify-between gap-3">
                    <span>{u.name}</span>
                    <span className={u.telegramChatId || push ? "text-brand" : "text-danger"}>
                      {[u.telegramChatId ? "Telegram ✓" : null, push ? `Phone ✓` : null].filter(Boolean).join(" · ") || "Not connected yet"}
                    </span>
                  </li>
                );
              })}
            </ul>
            <form action={testAlertAction}><button className="btn btn-secondary w-full" data-testid="test-alert">Send a test alert</button></form>
          </section>

          <form action={removeTelegramBotAction}>
            <button className="w-full py-2 text-sm text-danger underline">Remove the bot</button>
          </form>
        </>
      )}

      <section className="card space-y-3" data-testid="fcm-setup">
        <div>
          <h2 className="text-lg font-bold">App notifications (installed Android/iOS app)</h2>
          <p className="text-sm muted">The Wedaj app uses Firebase to send notifications to installed phones. Paste a dedicated FCM sender key once to turn it on. Telegram and browser notifications work without this.</p>
        </div>
        {fcmOn ? (
          <>
            <p className="font-semibold text-brand" data-testid="fcm-on">✓ App push is on{nativeCount ? ` · ${nativeCount} ${nativeCount === 1 ? "device" : "devices"} connected` : ""}</p>
            <form action={removeFcmAction}><button className="py-1 text-sm text-danger underline" data-testid="fcm-remove">Remove the Firebase key</button></form>
          </>
        ) : (
          <>
            <ol className="space-y-3 text-sm">
              <li className={step}><span className={n}>1</span><span>In the <a className="font-semibold text-brand underline" href="https://console.firebase.google.com" target="_blank" rel="noreferrer">Firebase console</a>, create a project and add an Android app with package <code>app.wedaj</code>. Download its <code>google-services.json</code> and add it to the app build (see MOBILE.md).</span></li>
              <li className={step}><span className={n}>2</span><span>In Google Cloud <em>IAM &amp; Admin → Service Accounts</em>, create a separate sender account, grant it only <em>Firebase Cloud Messaging API Admin</em>, then open its <em>Keys → Add key → Create new key → JSON</em>. Keep the downloaded file private.</span></li>
              <li className={step}><span className={n}>3</span><span>Paste the whole file here. It is stored encrypted and never shown again.</span></li>
            </ol>
            <form action={saveFcmAction} className="space-y-2">
              <label htmlFor="fcm" className="font-semibold">Firebase service-account JSON</label>
              <textarea id="fcm" name="fcm" rows={4} autoComplete="off" required placeholder='{ "type": "service_account", "project_id": "…", … }' className="w-full font-mono text-xs" data-testid="fcm-json" />
              <button className="btn btn-primary w-full" data-testid="fcm-save">Turn on app push</button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
