import { describe, expect, it } from "vitest";
import { signKhBody, verifyKhSignature } from "@/integrations/kursi-hikmah/signature";
import { khEventSchema } from "@/integrations/kursi-hikmah/types";

describe("webhook Kursi Hikmah", () => {
  const body = JSON.stringify({ id: "evt_1", type: "video.progress" });

  it("HMAC-SHA256 hex, menerima awalan sha256=", () => {
    const sig = signKhBody(body, "s3cret");
    expect(verifyKhSignature(body, sig, "s3cret")).toBe(true);
    expect(verifyKhSignature(body, `sha256=${sig}`, "s3cret")).toBe(true);
  });

  it("menolak tanda tangan kosong, salah, atau body berubah", () => {
    const sig = signKhBody(body, "s3cret");
    expect(verifyKhSignature(body, null, "s3cret")).toBe(false);
    expect(verifyKhSignature(body, sig, "lain")).toBe(false);
    expect(verifyKhSignature(body + " ", sig, "s3cret")).toBe(false);
    expect(verifyKhSignature(body, sig, "")).toBe(false);
  });

  it("memvalidasi bentuk kejadian sesuai kontrak usulan", () => {
    const base = {
      id: "evt_123",
      occurredAt: "2026-12-20T10:00:00Z",
      thalibId: "th_abc",
      classSlug: "indahkan-lukamu",
    };
    expect(
      khEventSchema.safeParse({ ...base, type: "video.progress", data: { videoId: "v1", percent: 64 } }).success,
    ).toBe(true);
    expect(
      khEventSchema.safeParse({
        ...base,
        type: "idea.submitted",
        data: { ideaId: "i", ayatRef: "QS 1:1", bidang: "pendidikan", text: "" },
      }).success,
    ).toBe(true);
    expect(
      khEventSchema.safeParse({ ...base, type: "video.progress", data: { videoId: "v1", percent: 140 } }).success,
    ).toBe(false);
    expect(khEventSchema.safeParse({ ...base, type: "tidak.dikenal", data: {} }).success).toBe(false);
  });
});
