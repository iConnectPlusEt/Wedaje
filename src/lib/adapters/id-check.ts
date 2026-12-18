// ID verification. The MVP stores the ID photo and selfie privately and an admin reviews them by hand.
// ID documents with explicit retention consent stay private until the account is deleted.
// Older submissions without that consent are deleted as soon as the review is done.
//
// Storage: a private S3-compatible bucket when its endpoint and credentials are present; otherwise a local folder for
// development and tests. OBJECT_STORAGE_* supports provider-neutral storage configuration.
// Later: replace the manual review with Fayda (VeriFayda / eSignet) or a provider such as Trinsic or Shufti.
import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { NodeHttpHandler } from "@smithy/node-http-handler";
import { HttpsProxyAgent } from "https-proxy-agent";
import { MAX_UPLOAD_BYTES, UPLOAD_DIR } from "../config";
import { stripMetadata } from "../strip-metadata";

const ALLOWED = new Map([
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"],
]);
const NAME = /^[a-f0-9-]{36}\.(jpg|png|webp)$/;
const BUCKET = process.env.OBJECT_STORAGE_BUCKET ?? process.env.NEON_STORAGE_BUCKET ?? "assets";
const PREFIX = "verification/";

// Prefer provider-neutral settings. Keep existing Neon/AWS names as fallbacks for current deployments.
function storageSettings() {
  const endpoint = process.env.OBJECT_STORAGE_ENDPOINT ?? process.env.NEON_STORAGE_ENDPOINT ?? process.env.AWS_ENDPOINT_URL_S3;
  const accessKeyId = process.env.OBJECT_STORAGE_ACCESS_KEY_ID ?? process.env.NEON_STORAGE_ACCESS_KEY_ID ?? process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.OBJECT_STORAGE_SECRET_ACCESS_KEY ?? process.env.NEON_STORAGE_SECRET_ACCESS_KEY ?? process.env.AWS_SECRET_ACCESS_KEY;
  // Neon embeds region in its endpoint; other S3-compatible stores should set OBJECT_STORAGE_REGION.
  const region = process.env.OBJECT_STORAGE_REGION ?? process.env.NEON_STORAGE_REGION ?? process.env.AWS_REGION ?? endpoint?.match(/\.([a-z]{2}-[a-z]+-\d)\.aws\.neon\.tech/)?.[1] ?? "us-east-1";
  return { endpoint, accessKeyId, secretAccessKey, region };
}

export function storageMode(): "s3-compatible" | "local-disk" {
  const { endpoint, accessKeyId, secretAccessKey } = storageSettings();
  return endpoint && accessKeyId && secretAccessKey ? "s3-compatible" : "local-disk";
}

let s3: S3Client | undefined;
function client(): S3Client {
  // Neon requires path-style addressing. Sandboxed environments that only allow an HTTPS proxy set HTTPS_PROXY;
  // production hosts do not.
  const { endpoint, accessKeyId, secretAccessKey, region } = storageSettings();
  const proxy = process.env.HTTPS_PROXY;
  return (s3 ??= new S3Client({
    endpoint,
    region,
    credentials: { accessKeyId: accessKeyId!, secretAccessKey: secretAccessKey! },
    forcePathStyle: true,
    ...(proxy ? { requestHandler: new NodeHttpHandler({ httpsAgent: new HttpsProxyAgent(proxy) }) } : {}),
  }));
}

const contentType = (name: string) => (name.endsWith(".png") ? "image/png" : name.endsWith(".webp") ? "image/webp" : "image/jpeg");

export async function storeVerificationImage(file: File, prefix = PREFIX): Promise<string> {
  const ext = ALLOWED.get(file.type);
  if (!ext) throw new Error("Upload a JPG, PNG or WebP photo.");
  if (file.size === 0) throw new Error("The photo is empty.");
  if (file.size > MAX_UPLOAD_BYTES) throw new Error("The photo must be smaller than 4 MB.");
  const name = `${randomUUID()}${ext}`;
  const body = stripMetadata(Buffer.from(await file.arrayBuffer())); // no GPS or camera details are ever stored
  if (storageMode() === "s3-compatible") {
    await client().send(new PutObjectCommand({ Bucket: BUCKET, Key: prefix + name, Body: body, ContentType: file.type }));
  } else {
    await fs.mkdir(path.join(UPLOAD_DIR, prefix), { recursive: true });
    await fs.writeFile(path.join(UPLOAD_DIR, prefix, name), body);
  }
  return name;
}

export async function readVerificationImage(name: string, prefix = PREFIX): Promise<{ data: Buffer; type: string } | null> {
  if (!NAME.test(name)) return null;
  try {
    if (storageMode() === "s3-compatible") {
      const res = await client().send(new GetObjectCommand({ Bucket: BUCKET, Key: prefix + name }));
      const bytes = await res.Body?.transformToByteArray();
      return bytes ? { data: Buffer.from(bytes), type: contentType(name) } : null;
    }
    return { data: await fs.readFile(path.join(UPLOAD_DIR, prefix, name)), type: contentType(name) };
  } catch {
    return null;
  }
}

export async function deleteVerificationImage(name: string | null | undefined, prefix = PREFIX) {
  if (!name || !NAME.test(name)) return;
  if (storageMode() === "s3-compatible") {
    await client().send(new DeleteObjectCommand({ Bucket: BUCKET, Key: prefix + name }));
  } else {
    await fs.rm(path.join(UPLOAD_DIR, prefix, name), { force: true });
  }
}

// Profile photos live in the same private bucket under photos/. They are only ever served through
// /api/photos/[userId], which checks who is asking.
const PHOTO_PREFIX = "photos/";
export const storeProfilePhoto = (file: File) => storeVerificationImage(file, PHOTO_PREFIX);
export const readProfilePhoto = (name: string) => readVerificationImage(name, PHOTO_PREFIX);
export const deleteProfilePhoto = (name: string | null | undefined) => deleteVerificationImage(name, PHOTO_PREFIX);
