export type PaymentStatus = "paid" | "pending" | "failed" | "expired";

export type Customer = { firstName: string; email: string; phone?: string };
export type Item = { id: string; name: string; price: number; quantity: number };

export interface PaymentGateway {
  readonly kind: "mock" | "sandbox" | "real";
  readonly merchant: "kelas" | "tarahum";
  createTransaction(input: {
    orderId: string;
    amount: number;
    customer: Customer;
    items: Item[];
  }): Promise<{ snapToken: string; redirectUrl: string }>;
  /** Verifikasi tanda tangan notifikasi (Midtrans HTTP notification). Lempar error bila tidak sah. */
  verifyNotification(body: unknown): Promise<{ orderId: string; status: PaymentStatus; grossAmount: number }>;
}

/** Bentuk notifikasi Midtrans yang dipakai (mock memakai bentuk yang sama). */
export type MidtransNotification = {
  order_id: string;
  status_code: string;
  gross_amount: string;
  signature_key: string;
  transaction_status: string;
  fraud_status?: string;
  payment_type?: string;
};
