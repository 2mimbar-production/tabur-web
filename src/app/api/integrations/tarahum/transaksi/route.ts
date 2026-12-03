import { NextResponse } from "next/server";
import { tarahum, TarahumWebhookError } from "@/integrations/tarahum";
import { AmalError, recordTransaction } from "@/features/amal/service";

/**
 * Webhook transaksi Tarahum → Tabur (SPEC §7.4, kontrak usulan v0 di docs/integrasi-tarahum.md).
 * Tanda tangan HMAC + cap waktu diverifikasi adapter. Idempoten per ID transaksi Tarahum.
 * Hanya transaksi `berhasil` yang menambah dana terkumpul.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  let tx;
  try {
    tx = tarahum.parseWebhook(raw, req.headers);
  } catch (e) {
    if (e instanceof TarahumWebhookError) return NextResponse.json({ error: e.message }, { status: e.status });
    throw e;
  }
  try {
    const r = await recordTransaction(tx, "webhook");
    // Fundraiser belum terdaftar: tetap 200 agar Tarahum tidak mengulang terus; disimpan untuk diperiksa host.
    return NextResponse.json({ ok: true, ...r, terdaftar: r.programId !== null });
  } catch (e) {
    if (e instanceof AmalError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error("[tarahum] gagal mencatat transaksi", e);
    return NextResponse.json({ error: "Gagal memproses" }, { status: 500 });
  }
}
