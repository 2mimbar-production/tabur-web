# Status build demo v0.1

Terakhir diperbarui: 3 Desember 2026 (SPEC revisi: menu 5 tab, isian tiket baru, ekspor CSV, antrean karya mandiri, kebun tampilan sementara).

Semua tahap M0–M9 sudah punya implementasi yang bisa dicoba dari ujung ke ujung.

**Staging: https://tabur-web-production2mimbar.vercel.app** (Vercel tim `production2mimbar`, fungsi di Singapura; database Supabase `tabur-staging`, Singapura). Setiap push ke `main` otomatis ter-deploy. Migrasi berjalan otomatis saat build; data demo diisi otomatis bila database kosong.

## Cara mencoba

1. Buka `/masuk` lalu pilih akun demo, atau pakai tombol **Masuk sebagai…** di header untuk berganti peran kapan saja.
2. Semua nama fiktif. Harga, tanggal, angka dana, nama ayat, dan isi karya adalah contoh.
3. Owner bisa menekan **Reset data demo** di `/owner?tab=sistem`.

## Akun demo

| Peran       | Akun                                                                                               | Catatan                                                                                                                                          |
| ----------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Owner       | Owner Tabur                                                                                        | KPI, log, atur peran, pengaturan sistem, reset                                                                                                   |
| Host        | Host Tabur                                                                                         | Check-in, etalase, konten, buka akses manual, moderasi                                                                                           |
| Pengampu    | Ustadz Budi                                                                                        | Pilih ≤ 5 karya, tetapkan                                                                                                                        |
| Mentor      | Mentor Hasan (Kelompok 1, **belum dikirim**), Mentor Zahra (Kelompok 2), Mentor Yusuf (Kelompok 3) | Kelompok 2 & 3 sudah dikirim ke pengampu                                                                                                         |
| Petani      | Faiz, Nadia, Rafi, Salma (K1) · Dimas, Aisyah, Bilal, Hana (K2) · Umar, Laila, Rizki, Zainab (K3)  | Sudah punya tiket, kelas, dan karya. **Faiz**: kebun penuh 12 pohon (6 jenis, 1 emas, 2 perak, 1 menunggu). **Nadia**: pekerja kebunnya tertidur |
| Petani baru | Ahmad Baru, Maryam Baru                                                                            | Belum punya tiket/kelas: pakai untuk mencoba alur dari awal                                                                                      |

## Skenario yang bisa dicoba

| Tahap | Fitur                                                                                                                                                  | Rute                                                                                                                               | Akun                                |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| M1    | Login demo, ganti peran; menu 5 tab (Beranda, Kelas, Kebun, Obrolan, Akun); Akun berisi tiket, rapor, profil, pengaturan + satu tautan Dashboard       | `/masuk`, `/akun`, `/dashboard`                                                                                                    | semua                               |
| M2–M3 | Tiket 4 langkah, profil tidak diminta ulang, sedekah + akad, bayar tiruan, e-tiket QR, undangan khusus                                                 | `/seminar/indahkan-lukamu` → `/demo/bayar/…` → `/tiket/…`                                                                          | Ahmad/Maryam                        |
| M2    | Check-in (ketik kode `TBR-DEMO01` … `TBR-DEMO12` atau scan QR), tutup seminar → tiket hangus                                                           | `/host?tab=checkin`                                                                                                                | Host                                |
| M2    | Isian tiket baru (sumber + "Lainnya", pernah kajian, pekerjaan, pertanyaan, kebutuhan khusus); pertanyaan muncul di host, kebutuhan khusus di check-in | `/seminar/indahkan-lukamu`, `/host?tab=pertanyaan`                                                                                 | Ahmad, Host                         |
| M4    | Checkout dengan 2 persetujuan → bayar tiruan → kelas terbuka → halaman peralihan → tiruan Kursi Hikmah                                                 | `/kelas/indahkan-lukamu`                                                                                                           | Ahmad/Maryam                        |
| M4    | Kursi Hikmah gagal → antrean → buka akses manual                                                                                                       | Owner: `/owner?tab=sistem` nyalakan "Simulasikan Kursi Hikmah gagal", lalu beli kelas sebagai Maryam, lalu Host: `/host?tab=akses` | Owner, Maryam, Host                 |
| M4/M6 | Kirim ide (tahap ide), tandai video, hadir live, ubah tahap, kumpulkan karya (judul, isi, ayat, bidang, cara tanam) → pohon baru                       | `/demo/kursi-hikmah/indahkan-lukamu`                                                                                               | petani berkelas                     |
| M5    | Obrolan campur (tidak dipisah ikhwan/akhwat): forum, grup mentor, DM, balas/sematkan/hapus/lapor, belum dibaca, panel melayang, layar penuh, embed     | `/chat`, `/embed/chat`                                                                                                             | semua                               |
| M5    | PWA: manifest, service worker (build produksi), izin notifikasi setelah kelas terbuka, panduan iOS                                                     | `/akun`, `/kelas/…/masuk`                                                                                                          | semua                               |
| M6    | Kebun (tampilan sementara 2D): klik/Enter pada pohon → kartu (benih, jenis, cara tanam, status, baca)                                                  | `/kebun`                                                                                                                           | Faiz                                |
| M6    | Lahan penuh (12/12) → banner + "Perluas lahan"; "Tulis karya" saat penuh → dialog "Lahanmu penuh" → perluas → formulir                                 | `/kebun`                                                                                                                           | Faiz                                |
| M6    | Tulis karya di luar kelas → pohon tumbuh dengan lencana jam pasir                                                                                      | `/kebun`                                                                                                                           | Faiz, petani yang pernah ikut kelas |
| M6    | Buah perak dan emas (berkedip), lencana perak/emas                                                                                                     | `/kebun`                                                                                                                           | Faiz                                |
| M6    | Pekerja kebun: pindah petak; tidur bila 14 hari tak dikunjungi; bangun saat pemilik datang                                                             | `/kebun/nadia` (pengunjung: tidur); masuk sebagai Nadia → `/kebun`                                                                 | Nadia                               |
| M6    | Kebun teman: hanya pohon yang sudah diperiksa; minta izin mencicipi; kebun privat                                                                      | `/kebun/faiz`                                                                                                                      | Nadia                               |
| M6    | Panen Terbaik: 5 karya emas siklus terakhir, tanpa skor                                                                                                | `/panen-terbaik`                                                                                                                   | semua                               |
| M6    | Aset bisa ditukar: taruh `public/kebun/<kunci>.png` (lihat `docs/aset.md`)                                                                             | –                                                                                                                                  | tim desain                          |
| M6/M7 | Antrean karya mandiri: tab "Untukku" (karya Rafi) dan "Antrean bersama" (karya Bilal, 9 hari) + "Ambil"                                                | `/mentor`                                                                                                                          | Mentor Hasan, Mentor Yusuf          |
| M6/M7 | Host memindahkan karya mandiri ke mentor tertentu                                                                                                      | `/host?tab=karya`                                                                                                                  | Host                                |
| M7    | Mentor pilih ≤ 10 + catatan wajib + kirim (terkunci); pengampu ≤ 5 + tetapkan; rapor terbit + notifikasi                                               | `/mentor`, `/pengampu`, `/rapor/indahkan-lukamu`                                                                                   | Mentor Hasan, Ustadz Budi, petani   |
| M8    | KPI dari `events`, ekspor CSV per seminar/kelas (tanpa isi karya), log kejadian, atur peran; Amal Club; toko pre-order                                 | `/owner?tab=ekspor`, `/amal-club`, `/toko`                                                                                         | Owner, petani                       |

## Tes

- `pnpm test` — 42 tes Vitest: tanda tangan Midtrans & HMAC, hak akses, aturan kurasi, aturan kebun (lahan, perluasan, pekerja tidur, notifikasi 14 hari, antrean bersama 7 hari, visibilitas, award), isian tiket baru, CSV, dan alur integrasi di basis data uji (tiket, sedekah, checkout → enrollment, antrean + akses manual, karya → pohon, pemeriksaan, lahan penuh → perluas, award + Panen Terbaik, antrean karya mandiri + Ambil + pindah host, ekspor CSV tanpa isi karya, check-in/hangus).
- `pnpm test:e2e` — Playwright (8 tes): alur tiket (isian baru) → kelas → ide → karya → kurasi → rapor; kebun penuh → perluas → tulis karya; kebun teman; menu 5 tab + Dashboard + unduh CSV; pertanyaan & kebutuhan khusus di host; antrean mentor "Ambil"; audit akses; semua halaman utama di 360 px.

## Langkah berikutnya

1. Bila nanti butuh domain sendiri (mis. `staging.tabur.id`), tambahkan di Vercel lalu perbarui `APP_URL`.
2. Tunggu spesifikasi Thālib & kontrak Kursi Hikmah (lihat `TODO(kursi-hikmah)` di kode).
3. Keputusan produser yang ditandai `TODO(produser)`.
