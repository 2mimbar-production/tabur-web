/** Angka aturan program. Ubah di sini, bukan di logika. */
import { kebun } from "./kebun";

export const program = {
  /** Maks. karya yang dipilih mentor per kelompok (SPEC §6.4) */
  maxMentorPicks: kebun.kurasi.maksMentor,
  /** Maks. karya yang dipilih pengampu per kelas (SPEC §6.4) */
  maxPengampuPicks: kebun.kurasi.maksPengampu,
  /** Petani per mentor (grup), dipakai bila classes.mentor_capacity kosong */
  defaultMentorCapacity: 50,
  /** Lama program kelas dalam pekan */
  weeks: 8,
  /** Nominal pilihan sedekah tiket (Rp) */
  sedekahOptions: [25_000, 50_000, 100_000, 250_000],
  /** Nominal pilihan wakaf Amal Club (Rp) */
  wakafOptions: [50_000, 100_000, 250_000, 500_000],
  /** Coba ulang pemanggilan Kursi Hikmah: jeda (detik) per percobaan */
  retryBackoffSeconds: [30, 120, 600, 1800, 3600],
  /** Riwayat chat per halaman */
  chatPageSize: 30,
  /** Interval polling chat & notifikasi (ms) */
  pollIntervalMs: 3000,
} as const;
