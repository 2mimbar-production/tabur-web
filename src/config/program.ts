/** Angka aturan program. Ubah di sini, bukan di logika. */
import { kebun } from "./kebun";

export const program = {
  /** Maks. karya yang dipilih mentor per kelompok (SPEC §6.4) */
  maxMentorPicks: kebun.kurasi.maksMentor,
  /** Maks. karya yang dipilih pengampu per kelas (SPEC §6.4) */
  maxPengampuPicks: kebun.kurasi.maksPengampu,
  /** Petani per mentor (grup), dipakai bila classes.mentor_capacity kosong */
  defaultMentorCapacity: 50,
  /** Lama program kelas dalam pekan: patokan, host boleh menahan fase (keputusan #108) */
  weeks: 8,
  /** Nominal pilihan sedekah tiket (Rp) */
  sedekahOptions: [25_000, 50_000, 100_000, 250_000],
  /** Coba ulang pemanggilan Kursi Hikmah: jeda (detik) per percobaan */
  retryBackoffSeconds: [30, 120, 600, 1800, 3600],
  /** Riwayat chat per halaman */
  chatPageSize: 30,
  /** Interval polling chat & notifikasi (ms) */
  pollIntervalMs: 3000,
  /** Amal Club: jeda polling progres program di halaman (ms), mendekati real-time setelah webhook Tarahum masuk */
  amalPollMs: 10_000,
  /** Berkas karya (keputusan #111): Word dan txt diambil teksnya, PDF hanya lampiran */
  berkasKarya: { maksMb: 5, ekstensi: ["docx", "txt", "pdf"] as const },
  /** Tiruan Kursi Hikmah: video dianggap sudah ditonton bila progresnya mencapai persen ini */
  khVideoSelesaiPersen: 90,
  /** Sapaan di depan nama yang dilewati saat memanggil nama depan (judul kebun, salam). Evaluasi A9. */
  sapaanDilewati: ["ustadz", "ustadzah", "mentor", "host", "owner", "panitia", "pengampu"] as readonly string[],
  /** Laman panitia (SPEC §6.1a) */
  panitia: {
    /** Panitia yang sama boleh membatalkan check-in dalam jangka ini (host kapan saja) */
    batalMenit: 5,
    /** Lama hasil scan tampil layar penuh (ms) */
    hasilTampilMs: 2500,
    /** Kode yang sama diabaikan sesaat setelah hasilnya ditutup, agar QR yang masih di depan kamera tidak terbaca ulang */
    abaikanKodeSamaMs: 5000,
    /** Batas tunggu jawaban server sebelum memakai hasil lokal dan mengantrekan pindaian (ms) */
    batasTungguMs: 3000,
    /** Pindaian offline paling lama yang masih diterima server (jam) */
    maksUmurPindaianJam: 24,
  },
} as const;
