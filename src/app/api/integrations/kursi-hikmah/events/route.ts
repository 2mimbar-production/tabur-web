import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { khEventSchema } from "@/integrations/kursi-hikmah";
import { verifyKhSignature } from "@/integrations/kursi-hikmah/signature";
import { processKhEvent } from "@/features/kelas/webhook";

/**
 * Webhook Kursi Hikmah → Tabur (SPEC §7.2).
 * Header X-Signature: HMAC-SHA256(body, KH_WEBHOOK_SECRET). Idempoten berdasarkan `id`.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifyKhSignature(raw, req.headers.get("x-signature"), env.khWebhookSecret)) {
    return NextResponse.json({ error: "Tanda tangan tidak sah" }, { status: 401 });
  }
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "JSON tidak valid" }, { status: 400 });
  }
  const parsed = khEventSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Kejadian tidak valid", issues: parsed.error.issues.slice(0, 5) },
      { status: 422 },
    );
  }
  try {
    const r = await processKhEvent(parsed.data, json);
    return NextResponse.json({ ok: true, ...r });
  } catch (e) {
    console.error("[kh] gagal memproses kejadian", e);
    return NextResponse.json({ error: "Gagal memproses" }, { status: 500 });
  }
}
