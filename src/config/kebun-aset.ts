/**
 * Peta aset Kebun Tabur (SPEC §9.2). Tahap ini memakai gambar pengganti yang
 * digambar kode. Bila file `public/kebun/<kunci>.png` ada, file itu yang dipakai.
 *
 * Cara menukar aset final:
 *   1. Taruh PNG di `public/kebun/<kunci>.png` (titik tumpu di tengah bawah).
 *   2. Jalankan `pnpm kebun:aset` (otomatis juga saat `pnpm dev`/`pnpm build`) untuk
 *      memperbarui daftar file yang terpasang.
 *
 * TODO(produser): samakan nama kunci dengan dokumen "Prompt Aset Kebun Tabur".
 */
import terpasang from "./kebun-aset.terpasang.json";

/** Ukuran petak isometrik (px pada sistem koordinat kebun). */
export const TILE = { w: 64, h: 32 } as const;

export type AsetSpec = {
  /** Lebar & tinggi gambar (px) pada sistem koordinat kebun. */
  w: number;
  h: number;
};

/** Aset tetap (bukan per jenis). */
export const ASET_TETAP = {
  "tile-rumput": { w: 64, h: 32 },
  "tile-tanah": { w: 54, h: 27 },
  saung: { w: 96, h: 96 },
  kolam: { w: 64, h: 36 },
  "papan-nama": { w: 80, h: 56 },
  "pekerja-sibuk": { w: 28, h: 44 },
  "pekerja-tidur": { w: 44, h: 28 },
  "lencana-menunggu": { w: 20, h: 20 },
  "lencana-perak": { w: 20, h: 20 },
  "lencana-emas": { w: 20, h: 20 },
  "buah-perak": { w: 8, h: 8 },
  "buah-emas": { w: 8, h: 8 },
} satisfies Record<string, AsetSpec>;

export type AsetTetap = keyof typeof ASET_TETAP;

/** Ukuran pohon & buah per jenis. Kunci: `pohon-<jenis>` dan `buah-<jenis>`. */
export const UKURAN_POHON: AsetSpec = { w: 64, h: 84 };
export const UKURAN_BUAH: AsetSpec = { w: 8, h: 8 };

/**
 * Titik tempel buah relatif terhadap titik tumpu pohon (tengah bawah), per jenis.
 * Bila jenis belum dicatat, dipakai `bawaan`.
 */
export const TITIK_BUAH: Record<string, { x: number; y: number }[]> = {
  bawaan: [
    { x: -10, y: -44 },
    { x: 9, y: -48 },
    { x: -2, y: -54 },
    { x: 11, y: -36 },
    { x: -12, y: -34 },
  ],
  kurma: [
    { x: -5, y: -50 },
    { x: 4, y: -49 },
    { x: 0, y: -45 },
  ],
  anggur: [
    { x: -8, y: -34 },
    { x: -5, y: -29 },
    { x: 8, y: -35 },
    { x: 11, y: -30 },
  ],
  labu: [
    { x: -8, y: -7 },
    { x: 9, y: -9 },
  ],
  pisang: [
    { x: 3, y: -48 },
    { x: 7, y: -45 },
    { x: 0, y: -43 },
  ],
};

/** Ubah nama jenis menjadi kunci aset: "Pohon yang baik" → "pohon-yang-baik". */
export function slugJenis(nama: string) {
  return nama
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export const kunciPohon = (jenis: string) => `pohon-${jenis}`;
export const kunciBuah = (jenis: string) => `buah-${jenis}`;

const tersedia = new Set<string>(terpasang as string[]);

/** Path file aset final bila sudah terpasang; null → pakai gambar pengganti. */
export function asetPath(kunci: string): string | null {
  return tersedia.has(kunci) ? `/kebun/${kunci}.png` : null;
}

export function titikBuah(jenis: string) {
  return TITIK_BUAH[jenis] ?? TITIK_BUAH.bawaan!;
}
