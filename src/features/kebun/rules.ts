import { kebun } from "@/config/kebun";

/** Aturan Kebun Tabur murni (SPEC §9.1), tanpa basis data supaya mudah dites. */

export const DAY_MS = 86_400_000;

export function capacity(cols: number, rows: number) {
  return cols * rows;
}

/** Petak pertama yang kosong, atau null bila lahan penuh. */
export function firstFreePlot(occupied: Iterable<number>, cols: number, rows: number): number | null {
  const taken = new Set(occupied);
  for (let i = 0; i < capacity(cols, rows); i++) if (!taken.has(i)) return i;
  return null;
}

export function isFull(plantedCount: number, cols: number, rows: number) {
  return plantedCount >= capacity(cols, rows);
}

/** "Perluas lahan" hanya muncul saat semua petak terisi (aturan 8). */
export function canExpand(plantedCount: number, cols: number, rows: number) {
  return isFull(plantedCount, cols, rows);
}

export function expandedCols(cols: number) {
  return cols + kebun.perluasan.tambahKolom;
}

/**
 * Indeks petak disimpan per kolom (kolom-major) dengan tinggi `rows`.
 * Perluasan menambah kolom di ujung, jadi indeks pohon lama tidak berubah.
 */
export function plotToCell(plotIndex: number, rows: number) {
  return { col: Math.floor(plotIndex / rows), row: plotIndex % rows };
}

/** Pekerja tertidur bila pemilik tidak membuka kebun selama N hari (aturan 11). */
export function workerAsleep(lastOwnerVisitAt: Date | null, since: Date, now = new Date()) {
  const ref = lastOwnerVisitAt ?? since;
  return now.getTime() - ref.getTime() >= kebun.hariSampaiPekerjaTidur * DAY_MS;
}

/** Notifikasi ajakan: tidak ada karya baru N hari, maksimal sekali per periode (aturan 12). */
export function shouldSendInactiveNotice(lastWorkAt: Date | null, lastNoticeAt: Date | null, now = new Date()) {
  if (!lastWorkAt) return false;
  if (now.getTime() - lastWorkAt.getTime() < kebun.hariSampaiNotifikasi * DAY_MS) return false;
  return !lastNoticeAt || lastNoticeAt.getTime() < lastWorkAt.getTime();
}

/** Pengunjung hanya melihat pohon yang sudah diperiksa mentor (aturan 6). */
export function visibleToVisitor(reviewStatus: "menunggu" | "diperiksa") {
  return reviewStatus === "diperiksa";
}

/** Menulis di luar kelas hanya untuk akun yang pernah ikut kelas (aturan 15). */
export function canWriteOutsideClass(everEnrolled: boolean) {
  return kebun.tulisDiLuarKelas === "semua" || everEnrolled;
}

/** Warna buah dari kurasi (aturan 7). */
export function fruitColor(award: "none" | "perak" | "emas", typeColor: string) {
  if (award === "emas") return kebun.buah.emas;
  if (award === "perak") return kebun.buah.perak;
  return typeColor;
}

/** Award otomatis saat pengampu menetapkan (SPEC §6.4 butir 7). */
export function awardFor(mentorPick: boolean, pengampuPick: boolean): "none" | "perak" | "emas" {
  if (pengampuPick) return "emas";
  if (mentorPick) return "perak";
  return "none";
}

/**
 * Antrean karya mandiri (SPEC §6.4 butir 7): karya masuk ke antrean bersama bila
 * mentor yang ditugasi tidak ada/tidak aktif, atau N hari belum memeriksa.
 */
export function shouldMoveToSharedQueue(
  w: {
    assignedMentorId: string | null;
    assignedAt: Date | null;
    inSharedQueue: boolean;
    reviewStatus: "menunggu" | "diperiksa";
  },
  mentorActive: boolean,
  now = new Date(),
) {
  if (w.reviewStatus !== "menunggu" || w.inSharedQueue) return false;
  if (!w.assignedMentorId || !mentorActive) return true;
  if (!w.assignedAt) return false;
  return now.getTime() - w.assignedAt.getTime() >= kebun.hariSampaiAntreanBersama * DAY_MS;
}
