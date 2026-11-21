"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { MessageError, sendDirectMessage, startConversation } from "@/lib/messages";
import { backWith, isRedirect, str } from "./helpers";

/** "Message {name}" on a profile: opens the conversation (creating it the first time). */
export async function startConversationAction(form: FormData) {
  const companionId = str(form, "companionId");
  const user = await requireUser(`/companions/${companionId}`);
  let id: string;
  try {
    id = (await startConversation(user, companionId)).id;
  } catch (e) {
    if (isRedirect(e)) throw e;
    if (e instanceof MessageError) return backWith(`/companions/${companionId}`, "error", e.message);
    throw e;
  }
  const first = str(form, "text");
  if (first) {
    try {
      await sendDirectMessage(user, id, first, new Date(), true); // no "Are you sure?" step here; still flagged for the safety team
    } catch (e) {
      if (e instanceof MessageError) return backWith(`/messages/${id}`, "error", e.message);
      throw e;
    }
  }
  redirect(`/messages/${id}`);
}

/** Fallback for sending without JavaScript; the chat screen normally posts to /api/conversations/[id]. */
export async function sendMessageAction(form: FormData) {
  const id = str(form, "conversationId");
  const user = await requireUser(`/messages/${id}`);
  try {
    await sendDirectMessage(user, id, str(form, "text"), new Date(), true);
  } catch (e) {
    if (e instanceof MessageError) return backWith(`/messages/${id}`, "error", e.message);
    throw e;
  }
  redirect(`/messages/${id}`);
}
