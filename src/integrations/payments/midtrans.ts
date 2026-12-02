import type { PaymentGateway } from "./types";
import { mapMidtransStatus, parseNotification, verifyMidtransSignature } from "./signature";

/** Midtrans Snap (sandbox atau produksi). */
export function createMidtransGateway(opts: {
  merchant: "kelas" | "tarahum";
  serverKey: string;
  production: boolean;
}): PaymentGateway {
  const snapBase = opts.production ? "https://app.midtrans.com" : "https://app.sandbox.midtrans.com";
  const apiBase = opts.production ? "https://api.midtrans.com" : "https://api.sandbox.midtrans.com";
  const auth = "Basic " + Buffer.from(opts.serverKey + ":").toString("base64");
  return {
    kind: opts.production ? "real" : "sandbox",
    merchant: opts.merchant,
    async createTransaction({ orderId, amount, customer, items }) {
      const res = await fetch(`${snapBase}/snap/v1/transactions`, {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json", authorization: auth },
        body: JSON.stringify({
          transaction_details: { order_id: orderId, gross_amount: amount },
          customer_details: { first_name: customer.firstName, email: customer.email, phone: customer.phone },
          item_details: items,
        }),
      });
      if (!res.ok) throw new Error(`Midtrans menolak transaksi (${res.status})`);
      const j = (await res.json()) as { token: string; redirect_url: string };
      return { snapToken: j.token, redirectUrl: j.redirect_url };
    },
    async verifyNotification(body) {
      const n = parseNotification(body);
      if (!verifyMidtransSignature(n, opts.serverKey)) throw new Error("Tanda tangan notifikasi tidak sah");
      // Konfirmasi ulang ke API status Midtrans (pertahanan berlapis).
      const res = await fetch(`${apiBase}/v2/${encodeURIComponent(n.order_id)}/status`, {
        headers: { accept: "application/json", authorization: auth },
      });
      const s = res.ok ? ((await res.json()) as { transaction_status: string; fraud_status?: string }) : null;
      const status = mapMidtransStatus(
        s?.transaction_status ?? n.transaction_status,
        s?.fraud_status ?? n.fraud_status,
      );
      return { orderId: n.order_id, status, grossAmount: Math.round(Number(n.gross_amount)) };
    },
  };
}
