import { randomUUID } from "crypto";
import { getSupabaseAdmin } from "./client";

const PRIVATE_BUCKETS = new Set(["matrimony-docs", "payment-receipts"]);

function bucketFor(key: string) {
  if (/receipt/i.test(key)) return "payment-receipts";
  if (/proof|selfie/i.test(key)) return "matrimony-docs";
  if (/banner/i.test(key)) return "offer-banners";
  if (/gallery|logo|product|photo/i.test(key)) return "shop-media";
  return "uploads";
}

function parsedDataUrl(value: string) {
  const match = /^data:([^;,]+);base64,([a-z0-9+/=\s]+)$/i.exec(value);
  if (!match || value.length < 64) return null;
  return { mime: match[1], bytes: Buffer.from(match[2].replace(/\s/g, ""), "base64") };
}

async function uploadDataUrl(value: string, key: string) {
  const admin = getSupabaseAdmin();
  const parsed = parsedDataUrl(value);
  if (!admin || !parsed) return value;
  const bucket = bucketFor(key);
  const ext = parsed.mime.includes("png") ? "png" : parsed.mime.includes("webp") ? "webp" : parsed.mime.includes("pdf") ? "pdf" : "jpg";
  const path = `${new Date().toISOString().slice(0, 10)}/${randomUUID()}.${ext}`;
  const { error } = await admin.storage.from(bucket).upload(path, parsed.bytes, { contentType: parsed.mime, upsert: false });
  if (error) return value;
  if (PRIVATE_BUCKETS.has(bucket)) {
    const signed = await admin.storage.from(bucket).createSignedUrl(path, 60 * 60 * 24 * 7);
    return signed.data?.signedUrl || value;
  }
  return admin.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

export async function externalizeMedia<T>(value: T, key = ""): Promise<T> {
  if (!getSupabaseAdmin()) return value;
  if (typeof value === "string") return await uploadDataUrl(value, key) as T;
  if (Array.isArray(value)) {
    const next = [];
    for (const item of value) next.push(await externalizeMedia(item, key));
    return next as T;
  }
  if (value && typeof value === "object") {
    const next: Record<string, unknown> = {};
    for (const [childKey, child] of Object.entries(value)) next[childKey] = await externalizeMedia(child, childKey);
    return next as T;
  }
  return value;
}
