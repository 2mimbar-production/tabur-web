import { describe, expect, it } from "vitest";
import { namaPanggilan } from "@/lib/format";
import { k } from "@/content/kamus";

describe("kerapian Paket 5 (evaluasi A6, A8, A9)", () => {
  it("nama panggilan melewati sapaan peran", () => {
    expect(namaPanggilan("Mentor Hasan")).toBe("Hasan");
    expect(namaPanggilan("Ustadz Budi")).toBe("Budi");
    expect(namaPanggilan("Owner Tabur")).toBe("Tabur");
    expect(namaPanggilan("Ahmad Fauzi")).toBe("Ahmad");
    expect(namaPanggilan("Mentor")).toBe("Mentor");
  });
  it("lede Panen Terbaik mengikuti jumlah karya emas", () => {
    expect(k.papan.lede(2)).toMatch(/^2 karya emas/);
    expect(k.papan.lede(0)).not.toMatch(/Lima/);
  });
  it("petunjuk isian tiket menyebut yang kurang", () => {
    expect(k.tiket.belumLengkap(["Domisili"], false)).toContain("Domisili");
    expect(k.tiket.belumLengkap([], false)).toContain("tiket hangus");
  });
});
