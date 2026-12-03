import { describe, expect, it } from "vitest";
import { kebun } from "@/config/kebun";
import {
  DAY_MS,
  awardFor,
  canExpand,
  canWriteOutsideClass,
  expandedCols,
  firstFreePlot,
  fruitColor,
  plotToCell,
  shouldSendInactiveNotice,
  visibleToVisitor,
  workerAsleep,
} from "@/features/kebun/rules";

const { kolom, baris } = kebun.lahanAwal;
const now = new Date("2026-12-20T00:00:00Z");
const ago = (d: number) => new Date(now.getTime() - d * DAY_MS);

describe("Kebun Tabur — aturan inti (SPEC §9.1)", () => {
  it("lahan awal 4 × 3 = 12 petak; petak pertama yang kosong dipakai", () => {
    expect(firstFreePlot([], kolom, baris)).toBe(0);
    expect(firstFreePlot([0, 1, 3], kolom, baris)).toBe(2);
    expect(
      firstFreePlot(
        Array.from({ length: 12 }, (_, i) => i),
        kolom,
        baris,
      ),
    ).toBeNull();
  });

  it("Perluas lahan hanya saat semua petak terisi; menambah satu kolom (3 petak)", () => {
    expect(canExpand(11, kolom, baris)).toBe(false);
    expect(canExpand(12, kolom, baris)).toBe(true);
    const cols = expandedCols(kolom);
    expect(cols).toBe(kolom + kebun.perluasan.tambahKolom);
    expect(
      firstFreePlot(
        Array.from({ length: 12 }, (_, i) => i),
        cols,
        baris,
      ),
    ).toBe(12);
  });

  it("indeks petak per kolom: pohon lama tetap di tempatnya setelah perluasan", () => {
    expect(plotToCell(0, baris)).toEqual({ col: 0, row: 0 });
    expect(plotToCell(4, baris)).toEqual({ col: 1, row: 1 });
    expect(plotToCell(12, baris)).toEqual({ col: 4, row: 0 });
  });

  it("pekerja tertidur setelah 14 hari pemilik tidak datang", () => {
    expect(workerAsleep(ago(13), ago(100), now)).toBe(false);
    expect(workerAsleep(ago(kebun.hariSampaiPekerjaTidur), ago(100), now)).toBe(true);
    expect(workerAsleep(null, ago(30), now)).toBe(true);
  });

  it("notifikasi ajakan setelah 14 hari tanpa karya, sekali per periode", () => {
    expect(shouldSendInactiveNotice(ago(13), null, now)).toBe(false);
    expect(shouldSendInactiveNotice(ago(15), null, now)).toBe(true);
    expect(shouldSendInactiveNotice(ago(15), ago(1), now)).toBe(false); // sudah dikirim
    expect(shouldSendInactiveNotice(ago(15), ago(20), now)).toBe(true); // periode baru
    expect(shouldSendInactiveNotice(null, null, now)).toBe(false);
  });

  it("pengunjung hanya melihat pohon yang sudah diperiksa", () => {
    expect(visibleToVisitor("menunggu")).toBe(false);
    expect(visibleToVisitor("diperiksa")).toBe(true);
  });

  it("menulis di luar kelas hanya untuk akun yang pernah ikut kelas", () => {
    expect(canWriteOutsideClass(false)).toBe(false);
    expect(canWriteOutsideClass(true)).toBe(true);
  });

  it("warna buah & award dari kurasi", () => {
    expect(awardFor(true, true)).toBe("emas");
    expect(awardFor(true, false)).toBe("perak");
    expect(awardFor(false, false)).toBe("none");
    expect(fruitColor("emas", "#123456")).toBe(kebun.buah.emas);
    expect(fruitColor("perak", "#123456")).toBe(kebun.buah.perak);
    expect(fruitColor("none", "#123456")).toBe("#123456");
  });
});
