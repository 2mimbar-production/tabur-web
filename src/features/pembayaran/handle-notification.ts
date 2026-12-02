import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { donations, orders } from "@/db/schema";
import { gatewayForOrder } from "@/integrations/payments";
import { track } from "@/lib/analytics";
import { onSedekahPaid } from "@/features/tiket/service";
import { onClassOrderPaid, requestOpenEnrollment } from "@/features/kelas/service";

export class NotificationError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

/**
 * Notifikasi Midtrans (SPEC §6.2 butir 4, §7.3). Tanda tangan diverifikasi
 * oleh gateway; idempoten berdasarkan order_id (status final tidak diubah lagi).
 */
export async function handlePaymentNotification(body: unknown) {
  const orderId = (body as { order_id?: unknown })?.order_id;
  if (typeof orderId !== "string") throw new NotificationError("order_id kosong");
  const gw = gatewayForOrder(orderId);
  if (!gw) throw new NotificationError("order_id tidak dikenal", 404);

  let verified;
  try {
    verified = await gw.verifyNotification(body);
  } catch (e) {
    throw new NotificationError((e as Error).message, 401);
  }

  if (gw.merchant === "kelas") {
    let openEnrollmentId: string | null = null;
    const res = await db.transaction(async (tx) => {
      const [o] = await tx.select().from(orders).where(eq(orders.orderId, verified.orderId)).for("update").limit(1);
      if (!o) throw new NotificationError("Order tidak ditemukan", 404);
      if (o.status === "paid") return { duplicate: true, status: o.status };
      if (verified.status === "paid" && verified.grossAmount !== o.amount) {
        throw new NotificationError("Nominal tidak sesuai", 409);
      }
      await tx
        .update(orders)
        .set({ status: verified.status, paidAt: verified.status === "paid" ? new Date() : null })
        .where(eq(orders.id, o.id));
      if (verified.status === "paid") {
        const e = await onClassOrderPaid(o.id, tx);
        openEnrollmentId = e?.id ?? null;
      }
      return { duplicate: false, status: verified.status };
    });
    // Panggil Kursi Hikmah setelah transaksi tersimpan.
    if (openEnrollmentId) await requestOpenEnrollment(openEnrollmentId);
    return res;
  }

  return db.transaction(async (tx) => {
    const [d] = await tx.select().from(donations).where(eq(donations.orderId, verified.orderId)).for("update").limit(1);
    if (!d) throw new NotificationError("Donasi tidak ditemukan", 404);
    if (d.status === "paid") return { duplicate: true, status: d.status };
    if (verified.status === "paid" && verified.grossAmount !== d.amount) {
      throw new NotificationError("Nominal tidak sesuai", 409);
    }
    await tx
      .update(donations)
      .set({ status: verified.status, paidAt: verified.status === "paid" ? new Date() : null })
      .where(eq(donations.id, d.id));
    if (verified.status === "paid") {
      if (d.kind === "sedekah_tiket") await onSedekahPaid(d.id, tx);
      else await track("amal.donated", { amount: d.amount }, d.userId, tx);
    }
    return { duplicate: false, status: verified.status };
  });
}

/** Cari transaksi (order kelas atau donasi) untuk halaman bayar tiruan & halaman hasil. */
export async function findPayment(orderId: string) {
  if (orderId.startsWith("KLS-")) {
    const [o] = await db.select().from(orders).where(eq(orders.orderId, orderId)).limit(1);
    return o
      ? { kind: "kelas" as const, amount: o.amount, status: o.status, userId: o.userId, refId: o.classId }
      : null;
  }
  const [d] = await db.select().from(donations).where(eq(donations.orderId, orderId)).limit(1);
  return d
    ? {
        kind: d.kind,
        amount: d.amount,
        status: d.status,
        userId: d.userId,
        refId: d.seminarId,
        ticketId: d.ticketId,
        akad: d.akadText,
      }
    : null;
}
