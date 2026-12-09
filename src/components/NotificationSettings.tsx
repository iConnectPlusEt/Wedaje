// "Notifications": Telegram (works on every phone) and phone notifications from the installed app.
import { connectTelegramAction, disconnectTelegramAction } from "@/app/actions/notify";
import { PushToggle } from "@/components/PushToggle";
import type { DictKey } from "@/i18n";
import { pushPublicKey } from "@/lib/adapters/webpush";
import { telegramBot } from "@/lib/settings";
import { Icon } from "@/components/Icon";

export async function NotificationSettings({ user, t, back, safety = false }: {
  user: { telegramChatId: string | null };
  t: (k: DictKey) => string;
  back: string;
  safety?: boolean;
}) {
  const bot = await telegramBot();
  const key = await pushPublicKey();
  if (!bot && !key) return null;
  return (
    <section className="card space-y-3" id="notifications" data-testid="notification-settings">
      <div>
        <h2 className="text-lg font-bold">{t("nt.title")}</h2>
        <p className="text-sm muted">{safety ? t("nt.subSafety") : t("nt.sub")}</p>
      </div>
      {bot && (user.telegramChatId ? (
        <form action={disconnectTelegramAction} className="flex items-center justify-between gap-3">
          <input type="hidden" name="back" value={back} />
          <span className="text-sm font-medium text-brand" data-testid="telegram-on"><Icon name="send" className="mr-1.5 inline" />{t("nt.tgOn")}</span>
          <button className="text-sm text-muted underline" data-testid="telegram-off">{t("nt.tgOff")}</button>
        </form>
      ) : (
        <form action={connectTelegramAction}>
          <input type="hidden" name="back" value={back} />
          <button className="btn btn-primary w-full" data-testid="telegram-connect"><Icon name="send" />{t("nt.tg")}</button>
        </form>
      ))}
      {key && (
        <PushToggle publicKey={key} labels={{ on: t("nt.pushOn"), turnOn: t("nt.push"), turnOff: t("nt.pushOff"), ios: t("nt.pushIos"), blocked: t("nt.pushBlocked"), unsupported: t("nt.pushNo"), hint: t("nt.pushHint") }} />
      )}
    </section>
  );
}
