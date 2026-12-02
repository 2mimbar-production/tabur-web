import type { Campaign } from "./types";

/**
 * TODO(produser/tarahum): isi milestone Amal Club masih contoh.
 * Mock: angka dasar dari seed, bertambah saat ada sedekah/wakaf demo yang lunas.
 */
export const MOCK_CAMPAIGN_BASE: Campaign = {
  title: "Wakaf pendidikan Madrasah Al-Fatih",
  milestones: [
    { name: "Perlengkapan kelas (contoh)", target: 25_000_000, collected: 25_000_000 },
    { name: "Perpustakaan madrasah (contoh)", target: 60_000_000, collected: 22_800_000 },
    { name: "Ruang belajar baru (contoh)", target: 150_000_000, collected: 0 },
  ],
  updatedAt: new Date("2026-12-01T00:00:00Z").toISOString(),
};
