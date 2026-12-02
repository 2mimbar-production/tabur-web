/**
 * Aturan Kebun Tabur versi dasar (SPEC §9).
 * TODO(produser): aturan game final menyusul; semua angka di sini boleh diganti.
 */
export const kebunConfig = {
  /** Jumlah petak kebun */
  plotCount: 12,
  /** Kolom petak di tampilan isometrik (12 petak = 4 × 3) */
  plotColumns: 4,
  /** Jenis benih bila bidang belum dipetakan di seed_types */
  fallbackSeedType: {
    name: "Benih",
    shape: "round" as const,
    leafColor: "#4fa83a",
    fruitColor: "#d6323f",
  },
  /**
   * Kegiatan belajar yang "menyiram" tanaman: tanaman tahap tunas naik ke pohon.
   * TODO(produser): pastikan kegiatan apa saja yang menumbuhkan tanaman.
   */
  wateringActivities: ["live.attended", "video.progress"] as string[],
  /** Persentase video minimal agar dihitung menyiram */
  wateringVideoPercent: 80,
  /** Karya menempel ke tanaman terakhir bila petani belum memilih */
  attachWorkTo: "latest_plant" as "latest_plant" | "none",
  /** Tingkat kebun: XP per aksi (sederhana) */
  xp: { seed: 10, plant: 20, fruit: 50, perLevel: 100 },
} as const;

export type PlantShape = "round" | "palm" | "ground" | "vine";
export type SeedStage = "kantong" | "tunas" | "pohon" | "berbuah";
