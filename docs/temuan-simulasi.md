# Temuan simulator satu siklus

Simulator: `pnpm test:simulasi` (`tests/simulasi/siklus.spec.ts`). Satu tes panjang dengan tujuh peran sekaligus (host, owner, Panitia Kedua, Maryam, Ahmad, Mentor Zahra, Ustadz Budi). Waktu dimajukan dengan jam demo di antara fase.

Alur yang dijalankan: host membuat kelas dan seminar baru → menugaskan panitia → dua petani mengambil tiket → panitia check-in Maryam → seminar ditutup (tiket Ahmad hangus) → keduanya membeli kelas → host membuat kelompok dan menempatkan lewat usulan → Fase 1 sampai 5 (forum, video, Pertanyaan Live, ide, Meja mentor, karya dari berkas .txt, kurasi) → pengampu menetapkan → rapor dan buah emas.

- Langkah wajib memakai `expect`: siklus berhenti bila gagal, dan foto semua peran disimpan di `test-results/simulasi/`.
- Harapan peran (notifikasi, tautan, keterangan) memakai `harap()`: tidak menghentikan siklus, dicatat di `test-results/simulasi/temuan.json`.

## Putaran 1 · 7 Desember 2026, 01.30 WIB

Siklus **lulus dari awal sampai Panen** setelah satu perbaikan (S1).

| #   | P   | Langkah | Peran    | Temuan                                                                                                                                                                            | Status                                                                     |
| --- | --- | ------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| S1  | P1  | 2.1     | host     | Setelah host membuat kelompok pertama di kelas baru, kolom usulan pembagian tetap "Belum berkelompok" sampai laman dimuat ulang. Simpan pembagian menjawab "Tidak ada perubahan". | ✅ diperbaiki (#114)                                                       |
| S2  | P2  | 0.3     | panitia  | Tidak ada tautan Laman panitia di navigasi atau Akun (sama dengan evaluasi B4).                                                                                                   | ❎ salah deteksi: Akun → Dashboard langsung membuka /panitia               |
| S3  | P2  | 1.1     | panitia  | Panitia yang bertugas di dua seminar dibawa `/panitia` ke seminar lama; tidak ada pilihan seminar.                                                                                | ❎ salah deteksi: /panitia menampilkan daftar bila lebih dari satu seminar |
| S4  | P2  | 2.2     | mentor   | Mentor tidak diberi tahu saat mendapat kelompok baru (dibuat host atau diganti).                                                                                                  | ❎ salah deteksi: notifikasi "Kamu menjadi mentor" sudah ada               |
| S5  | P2  | 4.4     | pengampu | Pengampu tidak diberi tahu saat mentor mengirim kelompok ke pengampu.                                                                                                             | ✅ diperbaiki (#115)                                                       |
| S6  | P3  | 0.3     | panitia  | Panitia tidak diberi tahu saat ditugaskan.                                                                                                                                        | ✅ diperbaiki (#118)                                                       |
| S7  | P3  | 1.3     | petani   | Peserta yang tiketnya hangus saat seminar ditutup tidak diberi tahu.                                                                                                              | ✅ diperbaiki (#116)                                                       |
| S8  | P3  | 2.2     | petani   | Petani tidak diberi tahu saat ditempatkan ke kelompok (siapa mentornya).                                                                                                          | ❎ salah deteksi: notifikasi "Kelompokmu sudah ada" sudah ada              |

**Yang sudah berjalan baik** (harapan terpenuhi): pengumuman fase sampai ke notifikasi petani; panel fase host menunjukkan 1 dari 2 peserta selesai menyimak; ajakan Pertanyaan Live di dashboard mentor; penanya diberi tahu saat dibahas; notifikasi Meja mentor ke mentor; notifikasi karya baru ke mentor; pohon muncul di kebun; petani diberi tahu karya diperiksa; ruang kelas, Panen Terbaik, dan panel host menunjukkan Panen; tidak ada galat konsol atau HTTP 5xx.

## Putaran 2 · 7 Desember 2026, 02.00 WIB

Alat simulator dibetulkan: pemeriksaan notifikasi kini hanya membaca isi laman (sebelumnya bisa tertukar dengan teks tersembunyi di menu), dan pemeriksaan tautan memakai alamat, bukan teks. Hasilnya S2, S3, S4, dan S8 ternyata salah deteksi.

| #   | P   | Langkah | Peran  | Temuan                                                                                                              | Status               |
| --- | --- | ------- | ------ | ------------------------------------------------------------------------------------------------------------------- | -------------------- |
| S9  | P2  | 1.3     | petani | Peserta yang hadir tidak diajak ke kelas lanjutan saat seminar ditutup, padahal pendaftaran kelasnya sedang dibuka. | ✅ diperbaiki (#116) |

Sisa setelah putaran 2: **S6** (P3, panitia tidak diberi tahu saat ditugaskan). Siklus lulus dalam ±30 detik tanpa galat.

## Putaran 4 · 7 Desember 2026, 02.00 WIB

S6 diperbaiki (#118). Simulator dijalankan ulang: **0 temuan**, tanpa galat konsol atau HTTP 5xx, siklus lulus dalam ±25 detik.

## Putaran 5 · 7 Desember 2026, 02.00 WIB

Simulator dijalankan dua kali berturut-turut dari data demo yang direset (server baru dinyalakan ulang). Kedua putaran: **0 temuan**, tanpa galat konsol atau HTTP 5xx, ±25 detik per siklus. Tidak ada temuan baru P1/P2. Semua temuan putaran 1–2 sudah diperbaiki atau terbukti salah deteksi.
