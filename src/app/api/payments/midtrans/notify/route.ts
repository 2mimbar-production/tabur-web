import { NextResponse } from "next/server";
import { handlePaymentNotification, NotificationError } from "@/features/pembayaran/handle-notification";

/**
 * Notifikasi Midtrans (kedua merchant). Verifikasi signature_key
 * SHA-512(order_id + status_code + gross_amount + server_key); idempoten per order_id.
 */
export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Body tidak valid" }, { status: 400 });
  }
  try {
    const r = await handlePaymentNotification(body);
    return NextResponse.json({ ok: true, ...r });
  } catch (e) {
    if (e instanceof NotificationError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error("[midtrans] gagal memproses notifikasi", e);
    return NextResponse.json({ error: "Gagal memproses" }, { status: 500 });
  }
}
