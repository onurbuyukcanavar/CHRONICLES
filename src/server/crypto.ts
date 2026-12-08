import "server-only";
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import type { Rng } from "@/engine/dice";

function secret(): Buffer {
  const s = process.env.APP_SECRET;
  if (!s || s.length < 32) throw new Error("APP_SECRET ortam değişkeni en az 32 karakter olmalı (.env)");
  return createHash("sha256").update(s).digest();
}

/** Sunucu tarafı kriptografik zar kaynağı — tüm gerçek atışlar buradan geçer. */
export const serverRng: Rng = (sides) => randomInt(1, sides + 1);

export function randomToken(bytes = 32) {
  return randomBytes(bytes).toString("base64url");
}

export function sha256(input: string) {
  return createHash("sha256").update(input).digest("hex");
}

export function sign(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

export function verifySignature(payload: string, signature: string): boolean {
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

export function encrypt(plain: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", secret(), iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return { encrypted: enc.toString("base64"), iv: iv.toString("base64"), authTag: cipher.getAuthTag().toString("base64") };
}

export function decrypt(encrypted: string, iv: string, authTag: string) {
  const d = createDecipheriv("aes-256-gcm", secret(), Buffer.from(iv, "base64"));
  d.setAuthTag(Buffer.from(authTag, "base64"));
  return Buffer.concat([d.update(Buffer.from(encrypted, "base64")), d.final()]).toString("utf8");
}
