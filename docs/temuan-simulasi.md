# Temuan simulator satu siklus

Simulator: `pnpm test:simulasi` (`tests/simulasi/siklus.spec.ts`). Satu tes panjang dengan tujuh peran sekaligus (host, owner, Panitia Kedua, Maryam, Ahmad, Mentor Zahra, Ustadz Budi). Waktu dimajukan dengan jam demo di antara fase.

Alur yang dijalankan: host membuat kelas dan seminar baru → menugaskan panitia → dua petani mengambil tiket → panitia check-in Maryam → seminar ditutup (tiket Ahmad hangus) → keduanya membeli kelas → host membuat kelompok dan menempatkan lewat usulan → Fase 1 sampai 5 (forum, video, Pertanyaan Live, ide, Meja mentor, karya dari berkas .txt, kurasi) → pengampu menetapkan → rapor dan buah emas.

- Langkah wajib memakai `expect`: siklus berhenti bila gagal, dan foto semua peran disimpan di `test-results/simulasi/`.
- Harapan peran (notifikasi, tautan, keterangan) memakai `harap()`: tidak menghentikan siklus, dicatat di `test-results/simulasi/temuan.json`.

## Putaran 1 · 7 Desember 2026, 01.30 WIB

Siklus **lulus dari awal sampai Panen** setelah satu perbaikan (S1).

| #   | P   | Langkah | Peran    | Temuan                                                                                                                                                                            | Status                                                      |
| --- | --- | ------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| S1  | P1  | 2.1     | host     | Setelah host membuat kelompok pertama di kelas baru, kolom usulan pembagian tetap "Belum berkelompok" sampai laman dimuat ulang. Simpan pembagian menjawab "Tidak ada perubahan". | ✅ diperbaiki (#114)                                        |
| S2  | P2  | 0.3     | panitia  | Tidak ada tautan Laman panitia di navigasi atau Akun (sama dengan evaluasi B4).                                                                                                   | ⏳                                                          |
| S3  | P2  | 1.1     | panitia  | Panitia yang bertugas di dua seminar dibawa `/panitia` ke seminar lama; tidak ada pilihan seminar.                                                                                | ⏳                                                          |
| S4  | P2  | 2.2     | mentor   | Mentor tidak diberi tahu saat mendapat kelompok baru (dibuat host atau diganti).                                                                                                  | ⏳                                                          |
| S5  | P2  | 4.4     | pengampu | Pengampu tidak diberi tahu saat mentor mengirim kelompok ke pengampu.                                                                                                             | ⏳                                                          |
| S6  | P3  | 0.3     | panitia  | Panitia tidak diberi tahu saat ditugaskan.                                                                                                                                        | ⏳                                                          |
| S7  | P3  | 1.3     | petani   | Peserta yang tiketnya hangus saat seminar ditutup tidak diberi tahu.                                                                                                              | ⏳                                                          |
| S8  | P3  | 2.2     | petani   | Petani tidak diberi tahu saat ditempatkan ke kelompok (siapa mentornya).                                                                                                          | ⏳ cek dulu: mungkin cukup notifikasi "Kelas sudah terbuka" |

**Yang sudah berjalan baik** (harapan terpenuhi): pengumuman fase sampai ke notifikasi petani; panel fase host menunjukkan 1 dari 2 peserta selesai menyimak; ajakan Pertanyaan Live di dashboard mentor; penanya diberi tahu saat dibahas; notifikasi Meja mentor ke mentor; notifikasi karya baru ke mentor; pohon muncul di kebun; petani diberi tahu karya diperiksa; ruang kelas, Panen Terbaik, dan panel host menunjukkan Panen; tidak ada galat konsol atau HTTP 5xx.
