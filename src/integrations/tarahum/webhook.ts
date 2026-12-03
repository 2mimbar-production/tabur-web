import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { TarahumWebhookError, type TarahumTransaction, type TarahumTxStatus } from "./types";

/**
 * KONTRAK USULAN v0 — webhook transaksi Tarahum → Tabur. Perlu disepakati dengan tim Tarahum.
 * Bila format resmi berbeda, cukup file ini yang diubah.
 *
 * POST /api/integrations/tarahum/transaksi
 * Header:
 *   X-Tarahum-Timestamp: detik Unix
 *   X-Tarahum-Signature: hex HMAC-SHA256(`${timestamp}.${rawBody}`, TARAHUM_WEBHOOK_SECRET)
 * Body:
 *   {
 *     "event_id": "evt_...",
 *     "transaction": {
 *       "id": "TRX-...",               // unik di Tarahum
 *       "fundraiser_id": "FR-...",
 *       "amount": 100000,              // rupiah, bilangan bulat
 *       "currency": "IDR",
 *       "status": "success" | "pending" | "failed" | "refunded",
 *       "occurred_at": "2026-12-03T10:00:00Z",
 *       "donor": { "consent": true, "name": "…", "thalib_id": "…" }   // opsional; tanpa email/WA
 *     }
 *   }
 */
export const SIGNATURE_HEADER = "x-tarahum-signature";
export const TIMESTAMP_HEADER = "x-tarahum-timestamp";
/** Toleransi selisih jam pengirim (detik), mencegah pengiriman ulang lama. */
export const MAX_SKEW_SECONDS = 300;

export function signTarahumBody(body: string, timestamp: number, secret: string) {
  return createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
}

export function verifyTarahumSignature(body: string, headers: Headers, secret: string, now = new Date()): boolean {
  if (!secret) return false;
  const ts = Number(headers.get(TIMESTAMP_HEADER));
  const sig = headers.get(SIGNATURE_HEADER) ?? "";
  if (!Number.isFinite(ts) || !/^[0-9a-f]{64}$/i.test(sig)) return false;
  if (Math.abs(now.getTime() / 1000 - ts) > MAX_SKEW_SECONDS) return false;
  const expected = Buffer.from(signTarahumBody(body, ts, secret), "hex");
  const given = Buffer.from(sig, "hex");
  return expected.length === given.length && timingSafeEqual(expected, given);
}

const STATUS: Record<string, TarahumTxStatus> = {
  success: "berhasil",
  pending: "menunggu",
  failed: "gagal",
  refunded: "dikembalikan",
};

export const proposedWebhookSchema = z.object({
  event_id: z.string().min(1).max(120),
  transaction: z.object({
    id: z.string().min(1).max(120),
    fundraiser_id: z.string().min(1).max(120),
    amount: z.number().int().positive().max(1_000_000_000_000),
    currency: z.literal("IDR"),
    status: z.enum(["success", "pending", "failed", "refunded"]),
    occurred_at: z.string().datetime({ offset: true }),
    donor: z
      .object({
        consent: z.boolean(),
        name: z.string().max(120).nullish(),
        thalib_id: z.string().max(120).nullish(),
      })
      .nullish(),
  }),
});

export type ProposedWebhook = z.infer<typeof proposedWebhookSchema>;

export function parseProposedWebhook(rawBody: string, headers: Headers, secret: string, now = new Date()) {
  if (!verifyTarahumSignature(rawBody, headers, secret, now)) {
    throw new TarahumWebhookError("Tanda tangan tidak sah", 401);
  }
  let json: unknown;
  try {
    json = JSON.parse(rawBody);
  } catch {
    throw new TarahumWebhookError("JSON tidak valid", 400);
  }
  const parsed = proposedWebhookSchema.safeParse(json);
  if (!parsed.success) throw new TarahumWebhookError("Isi webhook tidak sesuai kontrak", 422);
  const t = parsed.data.transaction;
  const consent = t.donor?.consent === true;
  return {
    transactionId: t.id,
    fundraiserId: t.fundraiser_id,
    amount: t.amount,
    status: STATUS[t.status]!,
    transactedAt: new Date(t.occurred_at).toISOString(),
    // Identitas dibuang bila donatur tidak mengizinkan.
    donor: consent ? { name: t.donor?.name?.trim() || null, thalibId: t.donor?.thalib_id ?? null } : null,
  } satisfies TarahumTransaction;
}

/** Susun webhook usulan v0 lengkap dengan header tanda tangan (dipakai tiruan Tarahum & tes). */
export function buildProposedWebhook(body: ProposedWebhook, secret: string, now = new Date()) {
  const raw = JSON.stringify(body);
  const ts = Math.floor(now.getTime() / 1000);
  return {
    raw,
    headers: {
      [TIMESTAMP_HEADER]: String(ts),
      [SIGNATURE_HEADER]: signTarahumBody(raw, ts, secret),
    } as Record<string, string>,
  };
}
