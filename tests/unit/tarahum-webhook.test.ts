import { describe, expect, it } from "vitest";
import {
  buildProposedWebhook,
  MAX_SKEW_SECONDS,
  parseProposedWebhook,
  SIGNATURE_HEADER,
  TIMESTAMP_HEADER,
  type ProposedWebhook,
} from "@/integrations/tarahum/webhook";
import { TarahumWebhookError } from "@/integrations/tarahum/types";

const secret = "rahasia-uji-tarahum";
const now = new Date("2026-12-03T10:00:00Z");
const body = (over: Partial<ProposedWebhook["transaction"]> = {}): ProposedWebhook => ({
  event_id: "evt_1",
  transaction: {
    id: "TRX-1",
    fundraiser_id: "FR-1",
    amount: 100_000,
    currency: "IDR",
    status: "success",
    occurred_at: "2026-12-03T09:59:00Z",
    donor: { consent: true, name: "Fulan (contoh)", thalib_id: "TH-1" },
    ...over,
  },
});
const errOf = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    return e as TarahumWebhookError;
  }
  throw new Error("tidak melempar");
};

describe("webhook Tarahum (kontrak usulan v0)", () => {
  it("menerima webhook bertanda tangan sah dan memetakan status", () => {
    const { raw, headers } = buildProposedWebhook(body(), secret, now);
    const t = parseProposedWebhook(raw, new Headers(headers), secret, now);
    expect(t).toEqual({
      transactionId: "TRX-1",
      fundraiserId: "FR-1",
      amount: 100_000,
      status: "berhasil",
      transactedAt: "2026-12-03T09:59:00.000Z",
      donor: { name: "Fulan (contoh)", thalibId: "TH-1" },
    });
    for (const [src, dst] of [
      ["pending", "menunggu"],
      ["failed", "gagal"],
      ["refunded", "dikembalikan"],
    ] as const) {
      const w = buildProposedWebhook(body({ status: src }), secret, now);
      expect(parseProposedWebhook(w.raw, new Headers(w.headers), secret, now).status).toBe(dst);
    }
  });

  it("membuang identitas donatur bila tidak ada izin", () => {
    const w = buildProposedWebhook(
      body({ donor: { consent: false, name: "Rahasia", thalib_id: "TH-9" } }),
      secret,
      now,
    );
    expect(parseProposedWebhook(w.raw, new Headers(w.headers), secret, now).donor).toBeNull();
    const w2 = buildProposedWebhook(body({ donor: null }), secret, now);
    expect(parseProposedWebhook(w2.raw, new Headers(w2.headers), secret, now).donor).toBeNull();
  });

  it("menolak tanda tangan salah, isi diubah, rahasia kosong, dan cap waktu kedaluwarsa (401)", () => {
    const { raw, headers } = buildProposedWebhook(body(), secret, now);
    expect(errOf(() => parseProposedWebhook(raw, new Headers(headers), "rahasia-lain", now)).status).toBe(401);
    expect(
      errOf(() => parseProposedWebhook(raw.replace("100000", "900000"), new Headers(headers), secret, now)).status,
    ).toBe(401);
    expect(errOf(() => parseProposedWebhook(raw, new Headers(headers), "", now)).status).toBe(401);
    const later = new Date(now.getTime() + (MAX_SKEW_SECONDS + 1) * 1000);
    expect(errOf(() => parseProposedWebhook(raw, new Headers(headers), secret, later)).status).toBe(401);
    const noSig = new Headers({ [TIMESTAMP_HEADER]: headers[TIMESTAMP_HEADER]! });
    expect(errOf(() => parseProposedWebhook(raw, noSig, secret, now)).status).toBe(401);
    expect(headers[SIGNATURE_HEADER]).toMatch(/^[0-9a-f]{64}$/);
  });

  it("menolak isi yang tidak sesuai kontrak (422)", () => {
    const bad = [
      body({ amount: -5 }),
      body({ amount: 10.5 }),
      { ...body(), transaction: { ...body().transaction, currency: "USD" } },
      { ...body(), transaction: { ...body().transaction, status: "paid" } },
    ] as ProposedWebhook[];
    for (const b of bad) {
      const w = buildProposedWebhook(b, secret, now);
      expect(errOf(() => parseProposedWebhook(w.raw, new Headers(w.headers), secret, now)).status).toBe(422);
    }
  });
});
