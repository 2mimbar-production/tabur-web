/**
 * Fase kelas (keputusan #104). Host menggerakkan fase; peserta tidak bisa mendahului fase,
 * tetapi bisa membuka kembali isi fase yang sudah lewat. Angka hari hanya target untuk
 * pengingat host; fase tidak berpindah otomatis.
 */
import type { ClassPhase } from "@/db/schema";
import { program } from "./program";

export const URUTAN_FASE: readonly ClassPhase[] = [
  "persiapan",
  "perkenalan",
  "materi",
  "live",
  "ide",
  "menulis",
  "kurasi",
  "panen",
] as const;

/**
 * Patokan lama satu kelas (keputusan #108). Hanya patokan: host menggerakkan fase berdasarkan
 * patokan ini dan boleh menahan fase bila rata-rata peserta belum selesai.
 */
export const PATOKAN_PEKAN_KELAS = program.weeks;

/**
 * Target lama fase dalam hari (null = tanpa target). Jumlahnya ±38 hari (±5,5 pekan);
 * sisa patokan 8 pekan menjadi ruang bagi host untuk menahan fase.
 * TODO(produser): bila pembagian per fase perlu diubah agar pas 8 pekan, ubah di sini.
 */
export const TARGET_HARI_FASE: Record<ClassPhase, number | null> = {
  persiapan: null,
  perkenalan: 2,
  materi: 14,
  live: 1,
  ide: 7,
  menulis: 7,
  kurasi: 7,
  panen: null,
};

/** Fase saat peserta (petani) hanya bisa membaca forum dan grup; DM ke mentor tetap terbuka (keputusan #104 Q2). */
export const FASE_FORUM_HANYA_BACA: readonly ClassPhase[] = ["persiapan", "materi"];

/** Fase saat ide boleh dikirim (merangkai ide, lalu tetap boleh saat menulis). */
export const FASE_IDE: readonly ClassPhase[] = ["ide", "menulis"];
/** Fase saat karya kelas boleh dikirim. */
export const FASE_KARYA: readonly ClassPhase[] = ["menulis"];
/** Fase saat mentor mengirim ke pengampu dan pengampu menetapkan. */
export const FASE_KURASI: ClassPhase = "kurasi";

export const indeksFase = (f: ClassPhase) => URUTAN_FASE.indexOf(f);
export const faseBerikut = (f: ClassPhase): ClassPhase | null => URUTAN_FASE[indeksFase(f) + 1] ?? null;
export const faseSebelum = (f: ClassPhase): ClassPhase | null => URUTAN_FASE[indeksFase(f) - 1] ?? null;
/** Fase `f` sudah dibuka (sedang berjalan atau sudah lewat) bila kelas berada di `kini`. */
export const faseTerbuka = (kini: ClassPhase, f: ClassPhase) => indeksFase(f) <= indeksFase(kini);

/**
 * Panel host menyarankan menahan fase bila target hari terlewati dan peserta yang selesai
 * masih di bawah persen ini. Hanya saran; keputusan tetap di host (keputusan #108).
 */
export const SARAN_TAHAN_DI_BAWAH_PERSEN = 50;

/** Ruang Pertanyaan Live (keputusan #109): peserta bertanya dan memberi +1 selama fase ini, sampai ruang ditutup. */
export const FASE_PERTANYAAN_LIVE: readonly ClassPhase[] = ["live"];
/** Batas pertanyaan aktif per peserta, supaya ruang tidak didominasi satu orang. */
export const MAKS_PERTANYAAN_LIVE_PER_PESERTA = 3;
export const PANJANG_PERTANYAAN_LIVE = 500;

/** Meja mentor (keputusan #112): petani menulis di sana hanya selama fase menulis; di luar itu hanya membaca. */
export const FASE_MEJA_MENTOR: readonly ClassPhase[] = ["ide", "menulis"];
