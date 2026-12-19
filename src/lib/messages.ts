import { isAdmin } from "./admin-access";
// Messaging before booking (like RentAFriend): a member writes to a companion, they agree what to do, when and
// where, then book. Contact details stay blocked so everyone stays protected by Wedaj (and the fee is fair).
import { db } from "./db";
import { checkMessage } from "./contact-filter";
import type { CurrentUser } from "./auth";
import { notifyMessage } from "./notify";
import { blockedIds, isBlockedBetween } from "./blocks";
import { missingCustomerMessageProfile } from "./customer-message-profile";
import { paymentsMode } from "./config";

export class MessageError extends Error {}
/** The message has words the safety team watches for: the sender is asked "Are you sure?" before it goes. */
export class MessageWarning extends MessageError {}
export const MAX_MESSAGE_LENGTH = 1000;
export const NEW_CONVERSATIONS_PER_DAY = 15;
export const NEW_ACCOUNT_MESSAGES_PER_HOUR = 20;

export const PLATONIC_MESSAGING_POLICY = "Wedaj is strictly platonic, not a dating platform. No romantic or sexual requests, dating, or private-room meetups. Violations can result in a permanent account ban.";

export async function acknowledgeMessagingRules(user: CurrentUser, now = new Date()) {
  const missing = missingCustomerMessageProfile(user);
  if (missing.length) throw new MessageError(`Complete your profile before messaging: add ${missing.join(", ")}. Go to Profile to finish.`);
  await db.user.update({ where: { id: user.id }, data: { platonicMessagingAcknowledgedAt: now } });
}

/** Opens (or reopens) the conversation between a member and a companion. */
export async function startConversation(user: CurrentUser, companionId: string, now = new Date(), acceptPlatonicRules = false) {
  if (user.banned) throw new MessageError("Your account can't send messages.");
  const missing = missingCustomerMessageProfile(user);
  if (missing.length) throw new MessageError(`Complete your profile before messaging: add ${missing.join(", ")}. Go to Profile to finish.`);
  if (!user.platonicMessagingAcknowledgedAt) {
    if (!acceptPlatonicRules) throw new MessageError(PLATONIC_MESSAGING_POLICY);
    await acknowledgeMessagingRules(user, now);
  }
  if (user.id === companionId) throw new MessageError("You can't message yourself.");
  const companion = await db.user.findUnique({ where: { id: companionId }, select: { id: true, role: true, banned: true, verificationStatus: true } });
  if (!companion || companion.role !== "COMPANION" || companion.banned || companion.verificationStatus !== "APPROVED") {
    throw new MessageError("This local friend isn't available.");
  }
  if (await isBlockedBetween(user.id, companionId)) throw new MessageError("This local friend isn't available.");
  const existing = await db.conversation.findUnique({ where: { customerId_companionId: { customerId: user.id, companionId } } });
  if (existing) return existing;
  const today = await db.conversation.count({ where: { customerId: user.id, createdAt: { gte: new Date(now.getTime() - 86_400_000) } } });
  if (today >= NEW_CONVERSATIONS_PER_DAY) throw new MessageError("You've started a lot of new conversations today. Please try again tomorrow.");
  return db.conversation.create({ data: { customerId: user.id, companionId, customerReadAt: now } });
}

export async function loadConversationFor(user: CurrentUser, id: string) {
  const c = await db.conversation.findUnique({
    where: { id },
    include: {
      customer: { select: { id: true, name: true, role: true, photo: true, verificationStatus: true, banned: true, likes: true, interests: true, prefLanguages: true } },
      companion: { select: { id: true, name: true, role: true, photo: true, banned: true, profile: { select: { avatarHue: true, hourlyRate: true, headline: true } } } },
    },
  });
  if (!c || (c.customerId !== user.id && c.companionId !== user.id && !isAdmin(user))) throw new MessageError("Conversation not found.");
  return c;
}

/** Sends a message. Phone numbers, emails, social handles and links are refused; risky words are flagged for the safety team. */
export async function sendDirectMessage(user: CurrentUser, conversationId: string, raw: string, now = new Date(), confirmed = false) {
  const c = await loadConversationFor(user, conversationId);
  if (c.customerId !== user.id && c.companionId !== user.id) throw new MessageError("Only the two people in this conversation can write here.");
  if (user.banned || c.customer.banned || c.companion.banned) throw new MessageError("This conversation is closed.");
  const missing = missingCustomerMessageProfile(user);
  if (missing.length) throw new MessageError(`Complete your profile before messaging: add ${missing.join(", ")}. Go to Profile to finish.`);
  const policy = user.platonicMessagingAcknowledgedAt
    ? user.platonicMessagingAcknowledgedAt
    : (await db.user.findUnique({ where: { id: user.id }, select: { platonicMessagingAcknowledgedAt: true } }))?.platonicMessagingAcknowledgedAt;
  if (!policy) throw new MessageError(PLATONIC_MESSAGING_POLICY);
  if (await isBlockedBetween(c.customerId, c.companionId)) throw new MessageError("This conversation is closed.");
  const text = raw.trim().slice(0, MAX_MESSAGE_LENGTH);
  if (!text) throw new MessageError("Write a message first.");
  // New accounts (under a day old) can send at most 20 messages an hour, so spam and scams can't scale.
  if (user.createdAt.getTime() > now.getTime() - 86_400_000) {
    const lastHour = await db.directMessage.count({ where: { senderId: user.id, createdAt: { gte: new Date(now.getTime() - 3_600_000) } } });
    if (lastHour >= NEW_ACCOUNT_MESSAGES_PER_HOUR) throw new MessageError("You've sent a lot of messages in the last hour. Please wait a little before sending more.");
  }
  const check = checkMessage(text);
  if (check.blocked) {
    throw new MessageError(`Please remove the ${check.reasons[0]}. Contact details stay private, so Wedaj can protect you both.`);
  }
  if (check.flagged && !confirmed) {
    const paymentReminder = paymentsMode() === "cbe"
      ? "After a booking is accepted, customers transfer to Wedaj by CBE before the meeting; companions can request payout after it ends. Never share PINs or codes."
      : "People pay in person after meeting. Never share PINs or codes.";
    throw new MessageWarning(`Wedaj is for platonic meetings in public places. ${paymentReminder} Messages like this are checked by the safety team. Send it anyway?`);
  }
  const mine = c.customerId === user.id ? { customerReadAt: now } : { companionReadAt: now };
  const [msg] = await db.$transaction([
    db.directMessage.create({ data: { conversationId: c.id, senderId: user.id, text, flagged: check.flagged } }),
    db.conversation.update({ where: { id: c.id }, data: { lastMessageAt: now, ...mine } }),
  ]);
  await notifyMessage(c.customerId === user.id ? c.companionId : c.customerId, user.name, `conv-${c.id}`, `/messages/${c.id}`, now);
  return msg;
}

export async function markRead(user: CurrentUser, conversationId: string, now = new Date()) {
  const c = await db.conversation.findUnique({ where: { id: conversationId }, select: { customerId: true, companionId: true } });
  if (!c) return;
  if (c.customerId === user.id) await db.conversation.update({ where: { id: conversationId }, data: { customerReadAt: now } });
  else if (c.companionId === user.id) await db.conversation.update({ where: { id: conversationId }, data: { companionReadAt: now } });
}

/** Inbox: newest first, with the other person, the last message and whether it's unread. */
export async function listConversations(userId: string) {
  const rows = await db.conversation.findMany({
    where: { OR: [{ customerId: userId }, { companionId: userId }] },
    orderBy: { lastMessageAt: "desc" },
    take: 100,
    include: {
      customer: { select: { id: true, name: true, role: true, photo: true } },
      companion: { select: { id: true, name: true, role: true, photo: true, profile: { select: { avatarHue: true } } } },
      messages: { orderBy: { createdAt: "desc" }, take: 1 },
    },
  });
  const hidden = await blockedIds(userId);
  return rows.filter((c) => !hidden.has(c.customerId === userId ? c.companionId : c.customerId)).map((c) => {
    const iAmCustomer = c.customerId === userId;
    const last = c.messages[0] ?? null;
    const readAt = iAmCustomer ? c.customerReadAt : c.companionReadAt;
    return {
      id: c.id,
      other: iAmCustomer ? c.companion : c.customer,
      hue: c.companion.profile?.avatarHue ?? 200,
      iAmCustomer,
      last,
      unread: !!last && last.senderId !== userId && (!readAt || readAt < last.createdAt),
    };
  });
}

export async function unreadCount(userId: string): Promise<number> {
  return (await listConversations(userId)).filter((c) => c.unread).length;
}
