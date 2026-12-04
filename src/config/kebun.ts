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
  /** Pekerja pindah petak tiap N milidetik (cadangan 2D). */
  pekerjaPindahMs: 2600,
  /** Gerak pekerja di kebun 3D. */
  pekerja: {
    /** Kecepatan jalan (petak per detik). */
    kecepatan: 0.85,
    /** Langkah kaki per detik. */
    langkahPerDetik: 2.6,
    /** Jumlah ayunan cangkul per petak. */
    ayunanCangkul: 3,
    /** Lama menyiram satu pohon (detik). */
    lamaSiramDetik: 2.8,
    /** Jeda diam (menoleh) sebelum pindah petak (detik). */
    jedaDiamDetik: 1.4,
  },
  /** Kamera kebun 3D (sudut tetap): batas zoom relatif terhadap ukuran awal. */
  kamera: { zoomMin: 0.7, zoomMax: 2.4 },
  /** Detail tampilan kebun 3D (turunkan bila berat di HP). */
  tampilan: { rumputPerPetak: 420, pohonHutan: 650 },
} as const;

export type PlantShape = "round" | "palm" | "vine" | "ground";
