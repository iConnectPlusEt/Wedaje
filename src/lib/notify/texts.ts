// What notifications say, in English and Amharic. Pure functions, unit tested.
// Messages never include the message text, phone numbers or addresses: only who and when, and a link.
export type NotifyEvent =
  | { kind: "BOOKING_REQUEST"; bookingId: string; from: string; when: string; activity: string; activityAm: string }
  | { kind: "BOOKING_ACCEPTED"; bookingId: string; by: string; when: string }
  | { kind: "BOOKING_DECLINED"; bookingId: string; by: string }
  | { kind: "TIME_SUGGESTED"; bookingId: string; by: string; when: string }
  | { kind: "BOOKING_CANCELLED"; bookingId: string; by: string; when: string }
  | { kind: "MESSAGE"; from: string; url: string }
  | { kind: "REMINDER"; bookingId: string; with: string; when: string; place: string }
  | { kind: "GUEST_CHECKED_IN"; bookingId: string; guest: string; place: string }
  | { kind: "ID_APPROVED"; companion: boolean }
  | { kind: "ID_REJECTED" };

export type NotifyText = { title: string; body: string; url: string };

export function notificationText(e: NotifyEvent, lang: string): NotifyText {
  const am = lang === "am";
  switch (e.kind) {
    case "BOOKING_REQUEST":
      return am
        ? { title: "አዲስ የቀጠሮ ጥያቄ", body: `${e.from} ${e.activityAm} ይፈልጋል/ትፈልጋለች፣ ${e.when}። ይቀበሉ ወይም ሌላ ሰዓት ይጠቁሙ።`, url: `/bookings/${e.bookingId}` }
        : { title: "New booking request", body: `${e.from} would like ${e.activity.toLowerCase()} on ${e.when}. Accept or suggest another time.`, url: `/bookings/${e.bookingId}` };
    case "BOOKING_ACCEPTED":
      return am
        ? { title: "ቀጠሮዎ ተረጋግጧል ✓", body: `${e.by} ተቀብሏል/ተቀብላለች፡ ${e.when}።`, url: `/bookings/${e.bookingId}` }
        : { title: "Your booking is confirmed ✓", body: `${e.by} said yes: ${e.when}.`, url: `/bookings/${e.bookingId}` };
    case "BOOKING_DECLINED":
      return am
        ? { title: "ጥያቄዎ አልተቀበለም", body: `${e.by} በዚህ ጊዜ አይመቻቸውም። ሌላ የአካባቢ ወዳጅ ይፈልጉ።`, url: `/bookings/${e.bookingId}` }
        : { title: "Request declined", body: `${e.by} can't make it this time. Try another local friend.`, url: `/bookings/${e.bookingId}` };
    case "TIME_SUGGESTED":
      return am
        ? { title: "ሌላ ሰዓት ተጠቁሟል", body: `${e.by} ${e.when} ይጠቁማል/ትጠቁማለች። ይቀበሉ ወይም አይቀበሉ።`, url: `/bookings/${e.bookingId}` }
        : { title: "A new time was suggested", body: `${e.by} suggests ${e.when}. Accept it or say no.`, url: `/bookings/${e.bookingId}` };
    case "BOOKING_CANCELLED":
      return am
        ? { title: "ቀጠሮ ተሰርዟል", body: `${e.by} የ${e.when} ቀጠሮውን ሰርዟል/ሰርዛለች።`, url: `/bookings/${e.bookingId}` }
        : { title: "Booking cancelled", body: `${e.by} cancelled the meeting on ${e.when}.`, url: `/bookings/${e.bookingId}` };
    case "MESSAGE":
      return am
        ? { title: "አዲስ መልእክት", body: `${e.from} መልእክት ልኮልዎታል።`, url: e.url }
        : { title: "New message", body: `${e.from} sent you a message.`, url: e.url };
    case "GUEST_CHECKED_IN":
      return am
        ? { title: "እንግዳዎ ደርሰዋል ✓", body: `${e.guest} ${e.place} ቼክ-ኢን አድርገዋል።`, url: `/bookings/${e.bookingId}` }
        : { title: "Your guest has arrived ✓", body: `${e.guest} checked in at ${e.place}.`, url: `/bookings/${e.bookingId}` };
    case "ID_APPROVED":
      return e.companion
        ? am
          ? { title: "መታወቂያዎ ተረጋግጧል ✓", body: "አሁን በፍለጋ ውስጥ ይታያሉ፣ ሰዎችም ሊቀጥሩዎት ይችላሉ።", url: "/dashboard" }
          : { title: "Your ID is approved ✓", body: "You now show in search and people can book you.", url: "/dashboard" }
        : am
          ? { title: "መታወቂያዎ ተረጋግጧል ✓", body: "አሁን የአካባቢ ወዳጅ መቅጠር ይችላሉ።", url: "/companions" }
          : { title: "Your ID is approved ✓", body: "You can now book a local friend.", url: "/companions" };
    case "ID_REJECTED":
      return am
        ? { title: "መታወቂያዎን ማረጋገጥ አልቻልንም", body: "እባክዎ ግልጽ የሆነ የመታወቂያ እና የራስ ፎቶ እንደገና ይላኩ።", url: "/profile" }
        : { title: "We couldn't approve your ID", body: "Please send a clear photo of your ID and a selfie again from your profile.", url: "/profile" };
    case "REMINDER":
      return am
        ? { title: "ቀጠሮዎ በአንድ ሰዓት ውስጥ ነው", body: `ከ${e.with} ጋር፣ ${e.when}፣ ${e.place}። ሲደርሱ ቼክ-ኢን ያድርጉ።`, url: `/bookings/${e.bookingId}` }
        : { title: "Your meeting is in 1 hour", body: `With ${e.with}, ${e.when} at ${e.place}. Check in when you arrive.`, url: `/bookings/${e.bookingId}` };
  }
}

export type SafetyInfo = {
  type: string; // SOS | LEAVE | MISSED_CHECKIN | TEST
  raisedBy: string;
  raisedByPhone?: string | null;
  other?: string;
  otherPhone?: string | null;
  trustedContact?: string | null;
  /** Set when a guest (booked for by someone else) raised it: the payer's name and phone. */
  bookedBy?: { name: string; phone?: string | null } | null;
  place?: string;
  when?: string;
  lat?: number | null;
  lng?: number | null;
  adminUrl: string;
};

const HEADLINE: Record<string, string> = {
  SOS: "🚨 SOS: someone needs help now",
  LEAVE: "⚠️ \"I need to leave\": someone wants to leave a meeting",
  MISSED_CHECKIN: "⏰ Missed safety check-in",
  TEST: "✅ Test alert: Wedaj safety alerts work",
};

/** The safety-team alert (English: the team reads English). Plain text, so it is safe in Telegram and push. */
export function safetyText(a: SafetyInfo): { title: string; body: string; mapUrl: string | null } {
  const mapUrl = typeof a.lat === "number" && typeof a.lng === "number" ? `https://maps.google.com/?q=${a.lat.toFixed(6)},${a.lng.toFixed(6)}` : null;
  const lines = [
    `${a.type === "MISSED_CHECKIN" ? "Local friend" : "From"}: ${a.raisedBy}${a.raisedByPhone ? ` (${a.raisedByPhone})` : ""}`,
    a.bookedBy ? `Guest, booked by: ${a.bookedBy.name}${a.bookedBy.phone ? ` (${a.bookedBy.phone})` : ""}` : null,
    a.other ? `With: ${a.other}${a.otherPhone ? ` (${a.otherPhone})` : ""}` : null,
    a.place ? `Place: ${a.place}${a.when ? `, ${a.when}` : ""}` : null,
    mapUrl ? `Last location: ${mapUrl}` : a.type === "TEST" ? null : "Location: not shared",
    a.trustedContact ? `Trusted contact: ${a.trustedContact}` : null,
    a.type === "LEAVE" ? "The other person was NOT told. Call or message them quietly." : null,
    `Open: ${a.adminUrl}`,
  ].filter(Boolean);
  return { title: HEADLINE[a.type] ?? `Safety alert: ${a.type}`, body: lines.join("\n"), mapUrl };
}

/** At most one message notification per conversation every 10 minutes. */
export const MESSAGE_NOTIFY_GAP_MS = 10 * 60_000;
export function shouldNotifyMessage(lastSentAt: Date | null, now: Date): boolean {
  return !lastSentAt || now.getTime() - lastSentAt.getTime() >= MESSAGE_NOTIFY_GAP_MS;
}

/** Meetings starting within the next hour that haven't had a reminder yet. */
export function reminderDue(b: { startAt: Date; reminderSentAt: Date | null; status: string }, now: Date): boolean {
  const ms = b.startAt.getTime() - now.getTime();
  return b.status === "PAID" && !b.reminderSentAt && ms > 0 && ms <= 60 * 60_000;
}
