import { env } from "@/lib/env";
import type { PaymentGateway } from "./types";
import { createMockGateway } from "./mock";
import { createMidtransGateway } from "./midtrans";

function make(merchant: "kelas" | "tarahum"): PaymentGateway {
  const serverKey =
    (merchant === "kelas" ? process.env.MIDTRANS_KELAS_SERVER_KEY : process.env.MIDTRANS_TARAHUM_SERVER_KEY) ??
    `mock-server-key-${merchant}`;
  const mode = env.integration.payments;
  if (mode === "mock") return createMockGateway(merchant, serverKey);
  return createMidtransGateway({ merchant, serverKey, production: mode === "real" });
}

/** payments.kelas = merchant Media2Mimbar; payments.tarahum = merchant Tarahum (SPEC §7.3). */
export const payments = {
  kelas: make("kelas"),
  tarahum: make("tarahum"),
};

/** Merchant ditentukan dari awalan order_id: KLS- → kelas; SDK-/WKF- → Tarahum. */
export function gatewayForOrder(orderId: string): PaymentGateway | null {
  if (orderId.startsWith("KLS-")) return payments.kelas;
  if (orderId.startsWith("SDK-") || orderId.startsWith("WKF-")) return payments.tarahum;
  return null;
}

export function serverKeyFor(merchant: "kelas" | "tarahum") {
  return (
    (merchant === "kelas" ? process.env.MIDTRANS_KELAS_SERVER_KEY : process.env.MIDTRANS_TARAHUM_SERVER_KEY) ??
    `mock-server-key-${merchant}`
  );
}
export type { PaymentGateway, PaymentStatus } from "./types";
