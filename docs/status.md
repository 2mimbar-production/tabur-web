# Status build demo v0.1

Terakhir diperbarui: 3 Desember 2026 (Kebun Tabur 3D sesuai SPEC terbaru).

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

| Tahap | Fitur                                                                                                                                   | Rute                                                                                                                               | Akun                                    |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| M1    | Login demo, ganti peran, halaman akun (profil baca saja, status dua gedung, persetujuan, notifikasi)                                    | `/masuk`, `/akun`                                                                                                                  | semua                                   |
| M2–M3 | Tiket 4 langkah, profil tidak diminta ulang, sedekah + akad, bayar tiruan, e-tiket QR, undangan khusus                                  | `/seminar/indahkan-lukamu` → `/demo/bayar/…` → `/tiket/…`                                                                          | Ahmad/Maryam                            |
| M2    | Check-in (ketik kode `TBR-DEMO01` … `TBR-DEMO12` atau scan QR), tutup seminar → tiket hangus                                            | `/host?tab=checkin`                                                                                                                | Host                                    |
| M4    | Checkout dengan 2 persetujuan → bayar tiruan → kelas terbuka → halaman peralihan → tiruan Kursi Hikmah                                  | `/kelas/indahkan-lukamu`                                                                                                           | Ahmad/Maryam                            |
| M4    | Kursi Hikmah gagal → antrean → buka akses manual                                                                                        | Owner: `/owner?tab=sistem` nyalakan "Simulasikan Kursi Hikmah gagal", lalu beli kelas sebagai Maryam, lalu Host: `/host?tab=akses` | Owner, Maryam, Host                     |
| M4/M6 | Kirim ide (tahap ide), tandai video, hadir live, ubah tahap, kumpulkan karya (judul, isi, ayat, bidang, cara tanam) → pohon baru        | `/demo/kursi-hikmah/indahkan-lukamu`                                                                                               | petani berkelas                         |
| M5    | Forum, grup mentor, DM, balas/sematkan/hapus/lapor, belum dibaca, panel melayang, layar penuh, embed                                    | `/chat`, `/embed/chat`                                                                                                             | semua                                   |
| M5    | PWA: manifest, service worker (build produksi), izin notifikasi setelah kelas terbuka, panduan iOS                                      | `/akun`, `/kelas/…/masuk`                                                                                                          | semua                                   |
| M6    | Kebun 3D low poly: putar & zoom, klik pohon → kartu (benih, jenis, cara tanam, status, baca)                                            | `/kebun`                                                                                                                           | Faiz                                    |
| M6    | Lahan penuh (12/12) → banner + "Perluas lahan"; "Tulis karya" saat penuh → dialog "Lahanmu penuh" → perluas → formulir                  | `/kebun`                                                                                                                           | Faiz                                    |
| M6    | Tulis karya di luar kelas (judul, ayat, bidang ilmu, cara tanam) → pohon tumbuh dengan lencana jam pasir                                | `/kebun`                                                                                                                           | Faiz, petani yang pernah ikut kelas     |
| M6    | Buah perak (10 besar mentor) dan emas bercahaya (5 terbaik Ustadz Budi)                                                                 | `/kebun`                                                                                                                           | Faiz                                    |
| M6    | Pekerja kebun: sibuk menyiram; tertidur bila 14 hari tak dikunjungi; bangun saat pemilik datang                                         | `/kebun/nadia` (pengunjung: tidur); masuk sebagai Nadia → `/kebun` (bangun)                                                        | Nadia                                   |
| M6    | Kebun teman: hanya pohon yang sudah diperiksa, judul saja; minta izin mencicipi; kebun privat                                           | `/kebun/faiz`                                                                                                                      | Nadia                                   |
| M6    | Papan Siklus: 5 karya emas siklus terakhir, tanpa skor                                                                                  | `/papan-siklus`                                                                                                                    | semua                                   |
| M6    | Daftar pohon (teks), cadangan 2D bila WebGL tidak ada, `prefers-reduced-motion`                                                         | `/kebun`                                                                                                                           | semua                                   |
| M6/M7 | Antrean pemeriksaan karya di luar kelas + "Tandai diperiksa"                                                                            | `/mentor`                                                                                                                          | Mentor Hasan                            |
| M7    | Mentor pilih ≤ 10 + catatan wajib + kirim (terkunci); pengampu ≤ 5 + tetapkan; rapor terbit + notifikasi; host publikasi/tarik; etalase | `/mentor`, `/pengampu`, `/rapor/indahkan-lukamu`, `/host?tab=etalase`, `/etalase`                                                  | Mentor Hasan, Ustadz Budi, petani, Host |
| M8    | KPI dari `events`, klasifikasi manual, log kejadian, atur peran; Amal Club (wakaf tiruan menambah progres); toko pre-order              | `/owner`, `/amal-club`, `/toko`                                                                                                    | Owner, petani                           |

## Tes

- `pnpm test` — 34 tes Vitest: tanda tangan Midtrans & HMAC, hak akses, aturan kurasi, aturan kebun (lahan, perluasan, pekerja tidur, notifikasi 14 hari, visibilitas, award), dan alur integrasi di basis data uji (tiket, sedekah idempoten, checkout → enrollment, antrean + akses manual, karya → pohon, pemeriksaan mentor, lahan penuh → perluas, award emas/perak + Papan Siklus, check-in/hangus).
- `pnpm test:e2e` — Playwright: alur tiket → kelas → ide → karya (pohon) → kurasi → rapor (buah emas); kebun Faiz penuh → perluas → tulis karya; kebun teman hanya menampilkan pohon yang sudah diperiksa; audit akses dashboard; semua halaman utama di lebar 360 px.

## Langkah berikutnya

1. Bila nanti butuh domain sendiri (mis. `staging.tabur.id`), tambahkan di Vercel lalu perbarui `APP_URL`.
2. Tunggu spesifikasi Thālib & kontrak Kursi Hikmah (lihat `TODO(kursi-hikmah)` di kode).
3. Keputusan produser yang ditandai `TODO(produser)`.
