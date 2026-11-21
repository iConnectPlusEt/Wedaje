// How people reach the Wedaj team. Change with CONTACT_PHONE / CONTACT_TELEGRAM / FOUNDER_NAME in Netlify.
export function contactPhone(): string {
  return process.env.CONTACT_PHONE?.trim() || "0953405253";
}

/** A Telegram link: a username (@name) or the phone number. */
export function contactTelegram(): { label: string; href: string } {
  const v = process.env.CONTACT_TELEGRAM?.trim() || contactPhone();
  if (v.startsWith("@")) return { label: v, href: `https://t.me/${v.slice(1)}` };
  const intl = v.replace(/\D/g, "").replace(/^0/, "251");
  return { label: v, href: `https://t.me/+${intl}` };
}

export function founderName(): string {
  return process.env.FOUNDER_NAME?.trim() || "Philipos";
}

export function telLink(phone = contactPhone()): string {
  return `tel:+${phone.replace(/\D/g, "").replace(/^0/, "251")}`;
}
