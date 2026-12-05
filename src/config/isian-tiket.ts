import type { TicketField } from "@/db/schema";

/**
 * Pilihan bidang pekerjaan peserta. Dipakai isian tiket standar dan usulan pengelompokan
 * mentor oleh host (keputusan #87). Ubah di sini atau langsung di editor isian tiket host.
 */
export const BIDANG_PEKERJAAN = [
  "Pendidikan (guru, dosen, pengajar)",
  "Kesehatan",
  "Ekonomi, bisnis, dan keuangan",
  "Teknik dan teknologi",
  "Hukum dan pemerintahan",
  "Komunikasi, media, dan kreatif",
  "Sosial dan dakwah",
  "Pelajar atau mahasiswa",
  "Mengurus rumah tangga",
  "Lainnya",
] as const;

/** Kunci isian yang dibaca usulan kelompok berdasarkan pekerjaan. */
export const KUNCI_PEKERJAAN = "pekerjaan";

/** Isian tiket standar (disepakati 3 Desember, SPEC §6.1 butir 2). Host bisa memuatnya di editor isian tiket. */
export const ISIAN_STANDAR: TicketField[] = [
  {
    key: "sumber",
    label: "Tahu Tabur dari mana?",
    type: "radio",
    options: ["Instagram", "YouTube", "Teman", "Komunitas", "Lainnya"],
    otherOption: "Lainnya",
    required: true,
  },
  {
    key: "pernah_kajian",
    label: "Pernah ikut kajian Ustadz Budi?",
    type: "radio",
    options: ["Belum", "Kadang", "Rutin"],
    required: true,
  },
  {
    key: KUNCI_PEKERJAAN,
    label: "Bidang pekerjaan",
    type: "select",
    options: [...BIDANG_PEKERJAAN],
    otherOption: "Lainnya",
    hint: "Dipakai untuk menyusun kelompok belajar yang sebidang.",
  },
  {
    key: "pertanyaan",
    label: "Pertanyaan untuk Ustadz Budi",
    type: "textarea",
    hint: "Akan dibaca saat sesi dialektika.",
  },
  {
    key: "kebutuhan_khusus",
    label: "Kebutuhan khusus",
    type: "multi",
    options: ["Kursi roda", "Membawa anak", "Lainnya"],
    otherOption: "Lainnya",
    hint: "Supaya tim event bisa menyiapkan tempat.",
  },
];
