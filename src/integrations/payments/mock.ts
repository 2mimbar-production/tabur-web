import type { PaymentGateway, MidtransNotification } from "./types";
import { mapMidtransStatus, midtransSignature, parseNotification, verifyMidtransSignature } from "./signature";

/**
 * Mock pembayaran: redirect ke /demo/bayar/[orderId] yang punya tombol
 * "Berhasil" dan "Gagal". Tombol itu mengirim notifikasi berbentuk Midtrans
 * (bertanda tangan) ke /api/payments/midtrans/notify — endpoint yang sama.
 */
export function createMockGateway(merchant: "kelas" | "tarahum", serverKey: string): PaymentGateway {
  return {
    kind: "mock",
    merchant,
    async createTransaction({ orderId }) {
      return { snapToken: `mock-${orderId}`, redirectUrl: `/demo/bayar/${encodeURIComponent(orderId)}` };
    },
    async verifyNotification(body) {
      const n = parseNotification(body);
      if (!verifyMidtransSignature(n, serverKey)) throw new Error("Tanda tangan notifikasi tidak sah");
      return {
        orderId: n.order_id,
        status: mapMidtransStatus(n.transaction_status, n.fraud_status),
        grossAmount: Math.round(Number(n.gross_amount)),
      };
    },
  };
}

/** Buat body notifikasi tiruan yang ditandatangani dengan server key mock. */
export function buildMockNotification(
  orderId: string,
  amount: number,
  outcome: "paid" | "failed",
  serverKey: string,
): MidtransNotification {
  const status_code = outcome === "paid" ? "200" : "202";
  const gross_amount = `${amount}.00`;
  return {
    order_id: orderId,
    status_code,
    gross_amount,
    transaction_status: outcome === "paid" ? "settlement" : "deny",
    fraud_status: "accept",
    payment_type: "qris",
    signature_key: midtransSignature(orderId, status_code, gross_amount, serverKey),
  };
}
