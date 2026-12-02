import { createHmac, timingSafeEqual } from "node:crypto";

/** X-Signature: HMAC-SHA256(body, KH_WEBHOOK_SECRET) dalam hex. */
export function signKhBody(body: string, secret: string): string {
  return createHmac("sha256", secret).update(body).digest("hex");
}

export function verifyKhSignature(body: string, signature: string | null, secret: string): boolean {
  if (!signature || !secret) return false;
  const expected = Buffer.from(signKhBody(body, secret), "hex");
  const given = Buffer.from(signature.replace(/^sha256=/, ""), "hex");
  return expected.length === given.length && timingSafeEqual(expected, given);
}
