import { describe, expect, it } from "vitest";
import { khProgress } from "@/features/kelas/kh-demo-progress";

const ids = ["v1", "v2"];
const run = (over: Partial<Parameters<typeof khProgress>[0]> = {}) =>
  khProgress({ videoIds: ids, videoPercent: {}, works: [], ditetapkan: false, threshold: 90, ...over });

describe("khProgress (Langkahmu tiruan Kursi Hikmah)", () => {
  it("awal: identitas selesai, video sedang berjalan", () => {
    const p = run();
    expect(p.current).toBe("video");
    expect(p.tahap).toBe(2);
    expect(p.selesai).toBe(1);
    expect(p.steps.find((s) => s.key === "video")?.state).toBe("berjalan");
  });

  it("video di bawah ambang belum dihitung ditonton", () => {
    expect(run({ videoPercent: { v1: 100, v2: 85 } }).watched).toBe(1);
  });

  it("karya terkirim → review mentor sedang dibaca (tahap 4 dari 5, 3/5)", () => {
    const p = run({ videoPercent: { v1: 100, v2: 95 }, works: [{ reviewStatus: "menunggu" }] });
    expect(p.current).toBe("review");
    expect(p.tahap).toBe(4);
    expect(p.selesai).toBe(3);
    expect(p.persen).toBe(60);
  });

  it("semua selesai setelah direview dan kurasi ditetapkan", () => {
    const p = run({ videoPercent: { v1: 100, v2: 100 }, works: [{ reviewStatus: "diperiksa" }], ditetapkan: true });
    expect(p.current).toBeNull();
    expect(p.selesai).toBe(5);
    expect(p.persen).toBe(100);
  });
});
