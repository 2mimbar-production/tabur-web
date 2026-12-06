# Peta Alur Acara · satu Siklus Panen

Pemetaan dokumen _Alur Acara Tabur_ (per fase, per peran) ke web saat ini. Ditulis 5 Desember 2026 dari pembacaan kode dan pengujian di [evaluasi-2026-12-04.md](evaluasi-2026-12-04.md).

**Tanda di kolom Status**

- ✅ ada dan sesuai.
- ⚠️ ada tetapi kurang atau belum bisa diuji.
- ❌ belum ada.
- 📌 menunggu keputusan produser.

**Singkatan**

- **N** = notifikasi (masuk ke `/notifikasi`, toast di aplikasi, push bila diizinkan).
- **E** = event analitik (`events`, dibaca KPI owner dan ekspor).
- **RT** = berubah tanpa memuat ulang. Saat ini pembaruan dilakukan dengan polling `program.pollIntervalMs`; notifikasi memicu `router.refresh()` lewat `live-layer.tsx`.

---

## Keputusan produser (5 Des) yang memengaruhi peta

| Kode | Keputusan                                                                                                                                                                                                                                                     |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| K1   | **Host membuat dan mengelola seminar serta kelas dari dashboard**, termasuk isi laman acara (tema, pembicara, deskripsi, susunan acara, tempat, gambar, kuota, isian tiket). Tidak boleh perlu mengubah kode. Fungsinya lebih lengkap dan tampilannya nyaman. |
| K2   | **Kelompok mentor diatur manual oleh host**, dibantu usulan otomatis berdasarkan **bidang pekerjaan** peserta. Ini mengganti "dibagi merata otomatis" di SPEC §6.2 butir 5.                                                                                   |
| K3   | **Pengumuman host**: tombol khusus "Kirim sebagai pengumuman" di forum. Pesannya otomatis tersemat, berlabel Pengumuman, dan mengirim push ke semua peserta kelas. Obrolan forum biasa tetap tanpa push.                                                      |
| K4   | **Tampilan dashboard yang berisi data memakai tabel**, misalnya daftar tiket, peserta, kehadiran, kelompok, karya, transaksi, dan peran. Di HP 360 px tabel boleh digeser mendatar dengan kolom pertama tetap terlihat.                                       |

---

## Fase 0 · Persiapan

| Peran       | Rute / komponen                                                                                                                                       | Status                                                                                                         |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Host        | `/host?tab=acara` → `/host/acara/seminar/…`, `/host/acara/kelas/…`: buat/ubah seminar & kelas, laman acara, isian tiket berbentuk form, tabel peserta | ✅ tahap 2a selesai (5 Des)                                                                                    |
| Host        | `/host?tab=panitia`: cari akun → Tambah / Cabut                                                                                                       | ✅ tampilannya daftar kartu → **K4**                                                                           |
| Owner       | `/owner?tab=peran`: ubah peran                                                                                                                        | ✅ mentor yang masih memegang kelompok aktif tidak bisa diturunkan sebelum host mengganti mentornya (tahap 2b) |
| Owner       | Pembuat tautan promosi ber-`utm` (termasuk YouTube)                                                                                                   | ❌ KPI sudah membaca `utm_source=youtube`, tetapi tautannya harus dirakit manual                               |
| Pengunjung  | `/`, `/seminar/[slug]`                                                                                                                                | ✅                                                                                                             |
| Petani baru | `/masuk` (Thālib tiruan) → `/seminar/[slug]` → isian 4 langkah → `/demo/bayar/…` → `/tiket/[id]`                                                      | ✅ isian lengkap, termasuk centang hangus                                                                      |
| Panitia     | `/panitia`, `/panitia/[seminar]`                                                                                                                      | ⚠️ tidak ada tautan di navigasi atau Akun                                                                      |

| #   | Serah terima                                                                    | E                                 | N   | Status                                                                                                                              |
| --- | ------------------------------------------------------------------------------- | --------------------------------- | --- | ----------------------------------------------------------------------------------------------------------------------------------- |
| 0.1 | Sedekah → Tarahum konfirmasi → tiket undangan khusus → **notifikasi ke petani** | `donation.paid`, `ticket.created` | —   | ⚠️ tiket terbit dan bertanda undangan, tetapi **tidak ada notifikasi**. Petani hanya melihatnya di halaman hasil bayar dan e-tiket. |
| 0.2 | Tiket terbit → kuota berkurang → KPI owner naik + sumber `utm`                  | `ticket.created` (props `utm`)    | —   | ✅ KPI tidak RT (perlu buka ulang), tidak apa-apa untuk owner                                                                       |
| 0.3 | Host menugaskan panitia → laman scan langsung bisa dibuka                       | —                                 | —   | ✅ (tanpa notifikasi ke panitia; usul: N "Kamu ditugaskan sebagai panitia …")                                                       |
| 0.4 | Host mengubah info → halaman seminar + e-tiket berubah                          | —                                 | —   | ✅ dibaca langsung dari DB                                                                                                          |

## Fase 1 · Menabur (seminar)

| Peran   | Rute / komponen                                                                                                                                        | Status                                               |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------- |
| Panitia | `/panitia/[seminar]`: `laman-scan.tsx` (QR, hijau/kuning/merah, cari manual, batalkan, penanda undangan & kebutuhan khusus, antrean offline IndexedDB) | ✅                                                   |
| Host    | `/host?tab=kehadiran` (`kehadiran-langsung.tsx`, RT), `/host?tab=pertanyaan`, tombol **Tutup seminar**                                                 | ✅ daftar hadir dan pertanyaan berupa kartu → **K4** |
| Owner   | `/owner`: KPI hadir/total, hangus, sedekah                                                                                                             | ✅                                                   |
| Petani  | `/tiket/[id]`, survei kepuasan seminar setelah hadir                                                                                                   | ✅                                                   |

| #   | Serah terima                                                                                                         | E                          | N                                | Status                                                                    |
| --- | -------------------------------------------------------------------------------------------------------------------- | -------------------------- | -------------------------------- | ------------------------------------------------------------------------- |
| 1.1 | Scan → `hadir` → angka di semua HP panitia, Kehadiran host, KPI owner                                                | `ticket.checked_in`        | —                                | ✅ panitia & host RT (polling), owner saat dibuka                         |
| 1.2 | Dua panitia memindai tiket yang sama (termasuk offline) → hanya pindaian pertama                                     | `ticket.checked_in` sekali | —                                | ✅ ada tes integrasi; **belum** diuji dengan 2 context browser            |
| 1.3 | Host menutup seminar → tiket belum hadir `hangus` → petani melihatnya → penugasan panitia berakhir → KPI hangus naik | `ticket.expired`           | —                                | ✅ ada tes integrasi                                                      |
| 1.4 | Pengingat seminar H-1                                                                                                | —                          | `pengingatSeminar` (cron harian) | ⚠️ ada, belum bisa disimulasikan tanpa **jam demo**                       |
| 1.5 | Siaran ulang YouTube → pendaftar kelas tercatat "kelas dari YouTube"                                                 | `class.paid` (props `utm`) | —                                | ✅ bila tautannya ber-`utm_source=youtube` (lihat pembuat tautan, Fase 0) |

## Fase 2 · Masuk kelas

| Peran  | Rute / komponen                                                                                                                                                 | Status                                                                     |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Petani | `/kelas/[slug]` (alur lima fase, 2 persetujuan; setelah terbuka menjadi ruang kelas per fase) → Midtrans tiruan → `/kelas/[slug]/masuk` (peralihan) → KH tiruan | ⚠️ harga kosong tetap bisa dibayar Rp0 (A1)                                |
| Petani | `/chat`: forum umum + grup mentor + DM mentor                                                                                                                   | ✅                                                                         |
| Mentor | `/mentor`: daftar petani kelompok                                                                                                                               | ⚠️ petani baru baru terlihat setelah punya karya; tidak ada daftar anggota |
| Host   | `/chat` forum (menulis, sematkan, **Kirim sebagai pengumuman**), `/host?tab=akses` (antrean coba ulang, buka manual)                                            | ✅ pengumuman tahap 2c                                                     |
| Host   | Pengelompokan petani ke mentor                                                                                                                                  | ❌ otomatis merata, tidak ada layar → **K2**                               |
| Owner  | KPI konversi tiket → kelas                                                                                                                                      | ✅                                                                         |

| #   | Serah terima                                                                                                                                                      | E                                                           | N                                             | Status                                                                                                       |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| 2.1 | Bayar → `menunggu_kh` → `terbuka` (tanpa kelompok) → host menempatkan di `/host/kelompok/[id]` (usulan per bidang pekerjaan) → grup + DM → N ke petani dan mentor | `class.paid`, `enrollment.opened`, `group.members_assigned` | `kelasTerbuka`, `masukKelompok`, `jadiMentor` | ✅ tahap 2b. Mentor melihat anggota di `/mentor`                                                             |
| 2.2 | KH gagal → antrean coba ulang → host melihat yang tertahan → buka manual → N ke petani                                                                            | `enrollment.opened` (`via: manual`)                         | `kelasTerbuka`                                | ✅ ada tes integrasi                                                                                         |
| 2.3 | Host mengirim pengumuman → tersemat + berlabel → push ke peserta terbuka, mentor, staf forum                                                                      | `announcement.sent`                                         | `pengumuman`                                  | ✅ tahap 2c                                                                                                  |
| 2.4 | Petani belum berkelompok / kelompok penuh                                                                                                                         | —                                                           | —                                             | ✅ masuk daftar "Belum berkelompok" + peringatan di semua tab host; kapasitas dicek saat menyimpan pembagian |

## Fase 3 · Memupuk (pekan 2–6)

| Peran  | Rute / komponen                                                             | Status                                                                                |
| ------ | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Petani | KH tiruan `/demo/kursi-hikmah/[slug]` → webhook `/api/kursi-hikmah/webhook` | ✅ bagian KH tiruan terbuka sesuai fase kelas (#104); klik video menambah hitungan    |
| Petani | `/akun`: progres video/live                                                 | ❌ progres hanya ada di rapor                                                         |
| Petani | `/chat` DM mentor                                                           | ✅                                                                                    |
| Mentor | `/mentor` (karya kelompok), `/chat`                                         | ✅                                                                                    |
| Host   | Pengingat (video tayang, live H-1, tenggat H-3/H-1)                         | ✅ manual lewat pengumuman (**K3**). Tidak dibuat penjadwal otomatis kecuali diminta. |
| Owner  | KPI penyelesaian, ekspor CSV kelas                                          | ✅                                                                                    |

| #   | Serah terima                                                   | E                                                  | N            | Status                                                                                                                    |
| --- | -------------------------------------------------------------- | -------------------------------------------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------- |
| 3.1 | Video/live di KH → progres di Akun petani + angka owner        | `video.progress`, `live.attended`, `stage.changed` | —            | ⚠️ event tercatat lewat webhook, tetapi tiruan KH tidak mengirimnya saat video diklik, dan Akun tidak menampilkan progres |
| 3.2 | Ide → benih dengan jenis sesuai bidang                         | `idea.submitted`                                   | —            | ✅ A4: daftar bidang seragam, form karya terisi dari ide (#110)                                                           |
| 3.3 | Karya → pohon → dashboard mentor; lahan penuh → ajakan perluas | `work.submitted`, `garden.tree_grown`              | `lahanPenuh` | ✅                                                                                                                        |
| 3.4 | Petani ↔ mentor chat pribadi; push saat tab tertutup           | —                                                  | `pesanBaru`  | ✅                                                                                                                        |
| 3.5 | Umpan balik ide oleh mentor                                    | —                                                  | —            | 📌 dianggap terjadi di Kursi Hikmah (tidak dibangun)                                                                      |

## Fase 4 · Membesarkan (pekan 7–8)

| Peran    | Rute / komponen                                                          | Status                                                                                                         |
| -------- | ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| Mentor   | `/mentor`: pilih ≤ 10, catatan rapor wajib, Kirim ke pengampu (terkunci) | ✅                                                                                                             |
| Pengampu | `/pengampu`: pilih ≤ 5, Tetapkan                                         | ✅ B3: daftar syarat + keterangan menunggu kelompok mana, konfirmasi sebelum Tetapkan, `TODO(produser)` (#113) |
| Sistem   | emas/perak, rapor, N, Panen Terbaik                                      | ✅                                                                                                             |
| Petani   | `/rapor/[kelas]`, `/kebun`, `/panen-terbaik`                             | ✅                                                                                                             |
| Petani   | Survei akhir kelas                                                       | 📌 tautan atau QR dari host, tidak dibangun di web                                                             |
| Host     | Pengumuman 5 karya terbaik, ajakan seminar berikutnya                    | ✅ lewat pengumuman forum (**K3**)                                                                             |
| Owner    | Ekspor CSV kelas                                                         | ✅                                                                                                             |

| #   | Serah terima                                                                                | E                                          | N             | Status                                                          |
| --- | ------------------------------------------------------------------------------------------- | ------------------------------------------ | ------------- | --------------------------------------------------------------- |
| 4.1 | 3 mentor mengirim → pengampu melihat gabungan; Tetapkan hanya bila semua terkirim           | `work.mentor_picked`                       | —             | ✅ + perlu keterangan dan `TODO(produser)`                      |
| 4.2 | Tetapkan → award → rapor terbit → N ke semua petani kelas → kebun dan Panen Terbaik berubah | `work.pengampu_picked`, `report.published` | `raporTerbit` | ✅                                                              |
| 4.3 | Kirim ke pengampu padahal masih ada karya "menunggu"                                        | —                                          | —             | ✅ C4: wajib diperiksa semua, dan hanya saat Fase Kurasi (#105) |

## Fase 5 · Setelah siklus

| Peran  | Rute / komponen                                                                                | Status                                                                       |
| ------ | ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Alumni | `/kebun` Tulis karya, `/kebun/[username]`, izin mencicipi, kebun privat, `/amal-club`, `/toko` | ✅                                                                           |
| Mentor | `/mentor` Untukku / Antrean bersama / Ambil                                                    | ✅                                                                           |
| Host   | `/host?tab=karya` Pindahkan                                                                    | ✅                                                                           |
| Owner  | KPI keaktifan setelah kelas                                                                    | ⚠️ ada event `garden.*`, belum ada angka khusus "setelah kelas" di dashboard |

| #   | Serah terima                                                                     | E                                                 | N                              | Status                                                                              |
| --- | -------------------------------------------------------------------------------- | ------------------------------------------------- | ------------------------------ | ----------------------------------------------------------------------------------- |
| 5.1 | Alumni menulis → Untukku mentor terakhir → diperiksa → judul terlihat pengunjung | `work.submitted`, `work.reviewed`                 | `karyaDiperiksa`               | ✅ diuji manual 4 Des. Mentor tidak diberi notifikasi ada karya baru (usul kecil).  |
| 5.2 | 7 hari → antrean bersama → Ambil → hilang dari mentor lain                       | `work.taken`                                      | —                              | ⚠️ logika ada dan dites dengan tanggal palsu. Simulasi lewat UI butuh **jam demo**. |
| 5.3 | A minta izin → N ke B → setuju/tolak                                             | `garden.taste_requested`, `garden.taste_approved` | `mintaCicip`, `cicipDisetujui` | ✅                                                                                  |
| 5.4 | Wakaf → Tarahum → progres Amal + angka owner                                     | `amal.donated`                                    | —                              | ✅                                                                                  |
| 5.5 | Pekerja kebun tidur setelah 14 hari, notifikasi ajakan 14 hari tanpa karya       | `notification.inactive_sent`                      | `kebunSepi`                    | ⚠️ butuh **jam demo**                                                               |

---

## Pertentangan dokumen alur dengan SPEC

| #   | Dokumen alur                                        | SPEC / kode                                           | Penyelesaian                                                          |
| --- | --------------------------------------------------- | ----------------------------------------------------- | --------------------------------------------------------------------- |
| P1  | Pengumuman host diterima semua peserta + push (2.3) | SPEC §7.5: push hanya untuk grup/DM; forum tanpa push | Diputuskan **K3** (pengumuman khusus)                                 |
| P2  | Grup mentor (2.1)                                   | SPEC §6.2: dibagi merata otomatis                     | Diputuskan **K2** (manual + usulan)                                   |
| P3  | Tiket bersedekah → notifikasi ke petani (0.1)       | SPEC §7.5 tidak menyebut notifikasi tiket             | Usul: tambah N "Tiket terbit" (perubahan kecil, menunggu persetujuan) |
| P4  | Host membuat seminar (Fase 0)                       | SPEC: dashboard host hanya mengelola konten yang ada  | Diputuskan **K1**                                                     |

## Prasyarat simulator (Tahap 2)

1. **Jam demo**: `sekarang()` di `src/lib/jam.ts`, offset dari tabel `demo_clock` hanya bila `DEMO_MODE`. Semua `new Date()` di logika bisnis diganti (±37 tempat). Aksi "Majukan waktu" hanya untuk owner dalam mode demo.
2. **Akun demo baru**: Maryam Baru (petani baru, belum bertiket) dan Panitia 2.
3. **Isian "Pekerjaan"** sekarang teks bebas. Untuk usulan kelompok (**K2**) perlu diubah menjadi pilihan kategori + "lainnya", diatur host per seminar.

## Urutan pembangunan yang diusulkan

| Tahap | Isi                                                                                                                                                                                                                                                                                                                  | Membuka langkah simulasi |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| 2     | Jam demo, akun Maryam dan Panitia 2                                                                                                                                                                                                                                                                                  | 1.4, 5.2, 5.5            |
| 2a ✅ | **Pengelola acara host (K1 + K4)**: buat/ubah seminar & kelas, editor laman acara, editor isian tiket berbentuk form, tabel peserta/tiket                                                                                                                                                                            | Fase 0 dari nol          |
| 2b ✅ | **Kelompok (K2 + K4)**: buat kelompok per kelas, pilih/ganti mentor, usulan berdasarkan pekerjaan, pindah petani, daftar belum berkelompok, ubah peran mentor meminta pengganti                                                                                                                                      | 2.1, 2.4, siklus kedua   |
| 2c ✅ | **Pengumuman (K3)**                                                                                                                                                                                                                                                                                                  | 2.3, Fase 3–4            |
| 2e ✅ | **Fase kelas A**: fase digerakkan host, ruang kelas peserta per fase, KH tiruan dan obrolan mengikuti fase, pengumuman otomatis (#104–#107). Berikutnya: ~~B ruang Pertanyaan Live~~ (selesai, #109), ~~C menulis~~ (selesai, #110–#112), ~~D kenyamanan kurasi~~ (selesai, #113). Berikutnya: simulator satu siklus | 2.x–4.x                  |
| 2d    | Perbaikan yang jelas melanggar SPEC: ~~checkout Rp0, Beranda~~ (selesai di 2a), KH tiruan menghitung video, bidang ilmu seragam, seed rapor bercatatan, keterangan Tetapkan + `TODO(produser)`                                                                                                                       | 3.1, 3.2, 4.1            |
| 3     | Simulator `tests/simulasi/siklus.spec.ts` (`pnpm test:simulasi`)                                                                                                                                                                                                                                                     | semua                    |
| 4     | `docs/temuan-simulasi.md`                                                                                                                                                                                                                                                                                            | —                        |
