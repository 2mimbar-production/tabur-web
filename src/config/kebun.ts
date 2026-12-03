/**
 * Aturan Kebun Tabur (SPEC §9.3). Semua angka game ada di sini, bukan di logika.
 * Konsep game sudah disetujui Ustadz Budi; nilai bisa disetel produser.
 */
export const kebun = {
  lahanAwal: { kolom: 4, baris: 3 },
  perluasan: { tambahKolom: 1 },
  hariSampaiPekerjaTidur: 14,
  hariSampaiNotifikasi: 14,
  kurasi: { maksMentor: 10, maksPengampu: 5 },
  /** Karya mandiri belum diperiksa mentor terakhir → antrean bersama setelah N hari. */
  hariSampaiAntreanBersama: 7,
  buah: { perak: "#d9dee5", emas: "#f6c63f" },
  /** Siapa yang boleh "Tulis karya" di luar kelas: hanya akun yang pernah ikut kelas. */
  tulisDiLuarKelas: "alumni" as "alumni" | "semua",

  // ── Tambahan untuk implementasi ───────────────────────
  /** Jenis pohon bila bidang ilmu belum dipetakan di seed_types. */
  jenisCadangan: { name: "Pohon", shape: "round" as PlantShape, leafColor: "#4fa83a", fruitColor: "#d6323f" },
  /** Cara tanam bawaan bila petani tidak memilih. */
  caraTanamBawaan: "Tadabbur tematik",
  /** Pekerja pindah petak tiap N milidetik (tampilan sementara). */
  pekerjaPindahMs: 2600,
} as const;

export type PlantShape = "round" | "palm" | "vine" | "ground";
