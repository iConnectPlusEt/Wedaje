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
    if (e instanceof MessageError) backWith(`/companions/${companionId}`, "error", e.message);
    throw e;
  }
  const first = str(form, "text");
  if (first) {
    try {
      await sendDirectMessage(user, id, first);
    } catch (e) {
      if (e instanceof MessageError) backWith(`/messages/${id}`, "error", e.message);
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
    await sendDirectMessage(user, id, str(form, "text"));
  } catch (e) {
    if (e instanceof MessageError) backWith(`/messages/${id}`, "error", e.message);
    throw e;
  }
  redirect(`/messages/${id}`);
}
