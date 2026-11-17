// ID verification. The MVP stores the ID photo and selfie privately and an admin reviews them by hand.
// Files are deleted as soon as the review is done; only the result is kept.
// Later: replace with Fayda (VeriFayda / eSignet) or a provider such as Trinsic or Shufti.
import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { MAX_UPLOAD_BYTES, UPLOAD_DIR } from "../config";

const ALLOWED = new Map([
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"],
]);

export async function storeVerificationImage(file: File): Promise<string> {
  const ext = ALLOWED.get(file.type);
  if (!ext) throw new Error("Upload a JPG, PNG or WebP photo.");
  if (file.size === 0) throw new Error("The photo is empty.");
  if (file.size > MAX_UPLOAD_BYTES) throw new Error("The photo must be smaller than 4 MB.");
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  const name = `${randomUUID()}${ext}`;
  await fs.writeFile(path.join(UPLOAD_DIR, name), Buffer.from(await file.arrayBuffer()));
  return name;
}

export async function readVerificationImage(name: string): Promise<{ data: Buffer; type: string } | null> {
  if (!/^[a-f0-9-]{36}\.(jpg|png|webp)$/.test(name)) return null;
  try {
    const data = await fs.readFile(path.join(UPLOAD_DIR, name));
    const type = name.endsWith(".png") ? "image/png" : name.endsWith(".webp") ? "image/webp" : "image/jpeg";
    return { data, type };
  } catch {
    return null;
  }
}

export async function deleteVerificationImage(name: string | null | undefined) {
  if (!name || !/^[a-f0-9-]{36}\.(jpg|png|webp)$/.test(name)) return;
  await fs.rm(path.join(UPLOAD_DIR, name), { force: true });
}
