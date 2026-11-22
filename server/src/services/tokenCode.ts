import crypto from "crypto";
import { env } from "../config/env";

// No 0/O/1/I/L so codes can be read aloud or typed by hand.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function newTokenCode(): string {
  const bytes = crypto.randomBytes(10);
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

function sign(code: string): string {
  return crypto.createHmac("sha256", env.JWT_SECRET).update(code).digest("hex").slice(0, 12);
}

/** The text encoded in the QR code: version . code . signature */
export function qrPayload(code: string): string {
  return `MT1.${code}.${sign(code)}`;
}

/** Returns the token code if the payload is well formed and correctly signed, otherwise null. */
export function parseQrPayload(payload: string): string | null {
  const m = /^MT1\.([A-Z0-9]{10})\.([a-f0-9]{12})$/.exec(payload.trim());
  if (!m) return null;
  const expected = Buffer.from(sign(m[1]));
  const given = Buffer.from(m[2]);
  return expected.length === given.length && crypto.timingSafeEqual(expected, given) ? m[1] : null;
}