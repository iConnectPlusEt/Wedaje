"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { BlockError, blockUser, unblockUser } from "@/lib/blocks";
import { backWith, safeNext, str } from "./helpers";

export async function blockAction(form: FormData) {
  const user = await requireUser("/messages");
  const otherId = str(form, "otherId");
  try {
    const { cancelled } = await blockUser(user.id, otherId);
    revalidatePath("/", "layout");
    const extra = cancelled ? ` ${cancelled === 1 ? "Your upcoming meeting with them was" : `${cancelled} upcoming meetings with them were`} cancelled.` : "";
    return backWith(safeNext(str(form, "back"), "/profile"), "notice", `Blocked. You won't see each other on Wedaj and they can't message or book you.${extra} You can unblock them from your profile.`);
  } catch (e) {
    if (e instanceof BlockError) return backWith(safeNext(str(form, "back"), "/profile"), "error", e.message);
    throw e;
  }
}

export async function unblockAction(form: FormData) {
  const user = await requireUser("/profile");
  await unblockUser(user.id, str(form, "otherId"));
  revalidatePath("/", "layout");
  return backWith("/profile#blocked", "notice", "Unblocked.");
}
