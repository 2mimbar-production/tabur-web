import { createHash, timingSafeEqual } from "node:crypto";
import type { MidtransNotification, PaymentStatus } from "./types";

/** signature_key = SHA-512(order_id + status_code + gross_amount + server_key) */
export function midtransSignature(orderId: string, statusCode: string, grossAmount: string, serverKey: string) {
  return createHash("sha512")
    .update(orderId + statusCode + grossAmount + serverKey)
    .digest("hex");
}

export function verifyMidtransSignature(n: MidtransNotification, serverKey: string): boolean {
  if (!serverKey || !n?.signature_key) return false;
  const expected = Buffer.from(midtransSignature(n.order_id, n.status_code, n.gross_amount, serverKey), "hex");
  const given = Buffer.from(String(n.signature_key), "hex");
  return expected.length === given.length && timingSafeEqual(expected, given);
}

/** Pemetaan status transaksi Midtrans → status Tabur. */
export function mapMidtransStatus(transactionStatus: string, fraudStatus?: string): PaymentStatus {
  switch (transactionStatus) {
    case "capture":
      return fraudStatus === "challenge" ? "pending" : fraudStatus === "deny" ? "failed" : "paid";
    case "settlement":
      return "paid";
    case "pending":
      return "pending";
    case "expire":
      return "expired";
    case "deny":
    case "cancel":
    case "failure":
    default:
      return "failed";
  }
}

export function parseNotification(body: unknown): MidtransNotification {
  const n = body as MidtransNotification;
  if (!n || typeof n !== "object" || typeof n.order_id !== "string" || typeof n.signature_key !== "string") {
    throw new Error("Notifikasi pembayaran tidak lengkap");
  }
  return n;
}
