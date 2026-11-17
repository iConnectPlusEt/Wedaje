// ID verification. The MVP stores the ID photo and selfie privately and an admin reviews them by hand.
// Files are deleted as soon as the review is done; only the result is kept.
//
// Storage: Neon Object Storage (a private, S3-compatible bucket) when AWS_ENDPOINT_URL_S3 and the AWS_* credentials
// that `neon deploy` pulls are present; otherwise a local folder for development and tests.
// Later: replace the manual review with Fayda (VeriFayda / eSignet) or a provider such as Trinsic or Shufti.
import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { NodeHttpHandler } from "@smithy/node-http-handler";
import { HttpsProxyAgent } from "https-proxy-agent";
import { MAX_UPLOAD_BYTES, UPLOAD_DIR } from "../config";

const ALLOWED = new Map([
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"],
]);
const NAME = /^[a-f0-9-]{36}\.(jpg|png|webp)$/;
const BUCKET = process.env.NEON_STORAGE_BUCKET ?? "assets";
const PREFIX = "verification/";

export function storageMode(): "neon-object-storage" | "local-disk" {
  return process.env.AWS_ENDPOINT_URL_S3 && process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY ? "neon-object-storage" : "local-disk";
}

let s3: S3Client | undefined;
function client(): S3Client {
  // Endpoint, region and credentials come from the standard AWS_* variables. Neon requires path-style addressing.
  // Sandboxed environments that only allow an HTTPS proxy set HTTPS_PROXY; production hosts do not.
  const proxy = process.env.HTTPS_PROXY;
  return (s3 ??= new S3Client({
    forcePathStyle: true,
    ...(proxy ? { requestHandler: new NodeHttpHandler({ httpsAgent: new HttpsProxyAgent(proxy) }) } : {}),
  }));
}

const contentType = (name: string) => (name.endsWith(".png") ? "image/png" : name.endsWith(".webp") ? "image/webp" : "image/jpeg");

export async function storeVerificationImage(file: File): Promise<string> {
  const ext = ALLOWED.get(file.type);
  if (!ext) throw new Error("Upload a JPG, PNG or WebP photo.");
  if (file.size === 0) throw new Error("The photo is empty.");
  if (file.size > MAX_UPLOAD_BYTES) throw new Error("The photo must be smaller than 4 MB.");
  const name = `${randomUUID()}${ext}`;
  const body = Buffer.from(await file.arrayBuffer());
  if (storageMode() === "neon-object-storage") {
    await client().send(new PutObjectCommand({ Bucket: BUCKET, Key: PREFIX + name, Body: body, ContentType: file.type }));
  } else {
    await fs.mkdir(UPLOAD_DIR, { recursive: true });
    await fs.writeFile(path.join(UPLOAD_DIR, name), body);
  }
  return name;
}

export async function readVerificationImage(name: string): Promise<{ data: Buffer; type: string } | null> {
  if (!NAME.test(name)) return null;
  try {
    if (storageMode() === "neon-object-storage") {
      const res = await client().send(new GetObjectCommand({ Bucket: BUCKET, Key: PREFIX + name }));
      const bytes = await res.Body?.transformToByteArray();
      return bytes ? { data: Buffer.from(bytes), type: contentType(name) } : null;
    }
    return { data: await fs.readFile(path.join(UPLOAD_DIR, name)), type: contentType(name) };
  } catch {
    return null;
  }
}

export async function deleteVerificationImage(name: string | null | undefined) {
  if (!name || !NAME.test(name)) return;
  if (storageMode() === "neon-object-storage") {
    await client().send(new DeleteObjectCommand({ Bucket: BUCKET, Key: PREFIX + name }));
  } else {
    await fs.rm(path.join(UPLOAD_DIR, name), { force: true });
  }
}
