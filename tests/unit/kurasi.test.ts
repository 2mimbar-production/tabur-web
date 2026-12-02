import { describe, expect, it } from "vitest";
import { program } from "@/config/program";
import { canMentorPick, canPengampuPick, canSendToPengampu, groupStage } from "@/features/kurasi/rules";

describe("aturan kurasi (SPEC §6.4)", () => {
  it("mentor maksimal sesuai konfigurasi dan terkunci setelah dikirim", () => {
    expect(canMentorPick("berjalan", program.maxMentorPicks - 1, true)).toBeNull();
    expect(canMentorPick("berjalan", program.maxMentorPicks, true)).toBe("batas");
    expect(canMentorPick("berjalan", program.maxMentorPicks, false)).toBeNull();
    expect(canMentorPick("dikirim_mentor", 0, true)).toBe("terkunci");
  });

  it("catatan rapor wajib untuk setiap petani sebelum dikirim", () => {
    expect(canSendToPengampu("berjalan", ["a", "b"], { a: "ok", b: " " })).toMatchObject({
      ok: false,
      reason: "catatan",
      missing: ["b"],
    });
    expect(canSendToPengampu("berjalan", ["a", "b"], { a: "ok", b: "ok" }).ok).toBe(true);
    expect(canSendToPengampu("dikirim_mentor", [], {}).reason).toBe("terkunci");
  });

  it("pengampu maksimal sesuai konfigurasi", () => {
    expect(canPengampuPick(false, program.maxPengampuPicks, true)).toBe("batas");
    expect(canPengampuPick(true, 0, true)).toBe("terkunci");
    expect(canPengampuPick(false, 0, true)).toBeNull();
  });

  it("status kelompok", () => {
    expect(groupStage("berjalan", false)).toBe("berjalan");
    expect(groupStage("dikirim_mentor", true)).toBe("rapor_terbit");
  });
});
