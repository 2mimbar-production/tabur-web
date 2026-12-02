"use server";

import { redirect } from "next/navigation";
import { env } from "@/lib/env";
import { assertUser } from "@/lib/auth/session";
import { postToSelf } from "@/lib/self-fetch";
import { serverKeyFor, gatewayForOrder } from "@/integrations/payments";
import { buildMockNotification } from "@/integrations/payments/mock";
import { findPayment } from "./handle-notification";

/**
 * Tombol "Berhasil"/"Gagal" di halaman bayar tiruan. Mengirim notifikasi
 * bertanda tangan ke /api/payments/midtrans/notify — endpoint yang sama
 * dengan Midtrans sungguhan.
 */
export async function mockPayAction(fd: FormData) {
  if (!env.demoMode || env.integration.payments !== "mock") throw new Error("Bayar tiruan tidak aktif");
  const user = await assertUser();
  const orderId = String(fd.get("orderId"));
  const outcome = fd.get("outcome") === "paid" ? "paid" : "failed";
  const p = await findPayment(orderId);
  const gw = gatewayForOrder(orderId);
  if (!p || !gw || p.userId !== user.id) throw new Error("Transaksi tidak ditemukan");
  if (p.status === "pending" || p.status === "failed") {
    const body = buildMockNotification(orderId, p.amount, outcome, serverKeyFor(gw.merchant));
    await postToSelf("/api/payments/midtrans/notify", JSON.stringify(body));
  }
  redirect(`/bayar/hasil/${encodeURIComponent(orderId)}`);
}
