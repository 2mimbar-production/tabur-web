# Status build demo v0.1

Terakhir diperbarui: 5 Desember 2026 (pengumuman, kelompok mentor, pengelola acara host, peta alur acara, jam demo, akun Panitia Kedua).

Semua tahap M0–M9 sudah punya implementasi yang bisa dicoba dari ujung ke ujung.

**Staging: https://tabur-web-production2mimbar.vercel.app** (Vercel tim `production2mimbar`, fungsi di Singapura; database Supabase `tabur-staging`, Singapura). Setiap push ke `main` otomatis ter-deploy. Migrasi berjalan otomatis saat build; data demo diisi otomatis bila database kosong.

## Tampilan merek baru (16 Desember 2026)

Seluruh web memakai panduan merek baru (keputusan #119–#120). Beranda berbentuk bagian-bagian bentang penuh seperti preview artifact; header, menu bawah, dan footer gelap. latar sage terang, hero arang bertekstur huruf Arab dengan kaligrafi kuas, tombol limau di latar gelap, label sorot kuning ("Gratis" di laman seminar), huruf judul Lexend. Kaligrafi dan pola masih potongan sementara dari gambar panduan.

Sejak 19 Desember (keputusan #121) laman seminar, kelas, toko, dan Amal Club juga berbentuk bagian bentang penuh dengan hero arang.

## Cara mencoba

1. Buka `/masuk` lalu pilih akun demo, atau pakai tombol **Masuk sebagai…** di header untuk berganti peran kapan saja.
2. Semua nama fiktif. Harga, tanggal, angka dana, nama ayat, dan isi karya adalah contoh.
3. Owner bisa menekan **Reset data demo** di `/owner?tab=sistem`.

## Akun demo

| Peran       | Akun                                                                                               | Catatan                                                                                                                                          |
| ----------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Owner       | Owner Tabur                                                                                        | KPI, log, atur peran, pengaturan sistem, reset                                                                                                   |
| Host        | Host Tabur                                                                                         | Tab Kehadiran & Panitia, konten, buka akses manual, moderasi; bisa membuka laman panitia seminar mana pun                                        |
| Pengampu    | Ustadz Budi                                                                                        | Pilih ≤ 5 karya, tetapkan                                                                                                                        |
| Mentor      | Mentor Hasan (Kelompok 1, **belum dikirim**), Mentor Zahra (Kelompok 2), Mentor Yusuf (Kelompok 3) | Kelompok 2 & 3 sudah dikirim ke pengampu                                                                                                         |
| Petani      | Faiz, Nadia, Rafi, Salma (K1) · Dimas, Aisyah, Bilal, Hana (K2) · Umar, Laila, Rizki, Zainab (K3)  | Sudah punya tiket, kelas, dan karya. **Faiz**: kebun penuh 12 pohon (6 jenis, 1 emas, 2 perak, 1 menunggu). **Nadia**: pekerja kebunnya tertidur |
| Petani baru | Ahmad Baru, Maryam Baru                                                                            | Belum punya tiket/kelas: pakai untuk mencoba alur dari awal                                                                                      |
| Panitia     | Panitia Tabur, Panitia Kedua (kelompok **Panitia** di pemilih akun)                                | Peran utama petani, ditugaskan sebagai panitia seminar "Indahkan Lukamu". Dashboard → Laman panitia                                              |

## Mencoba laman panitia (check-in seminar)

1. Masuk sebagai **Panitia Tabur** (kelompok "Panitia" di `/masuk` atau pemilih **Masuk sebagai…**). Buka **Akun → Dashboard** atau langsung `/panitia`; karena hanya ditugaskan di satu seminar, laman scan langsung terbuka.
2. Izinkan kamera. Arahkan ke QR e-tiket (buka `/tiket/…` milik petani di HP/laptop lain, atau tampilkan QR kode di bawah).
   - **Hijau** "Silakan masuk": tiket aktif, mis. `TBR-DEMO01` (Faiz, ada penanda _Undangan khusus_), `TBR-DEMO03` (Rafi, _Kebutuhan khusus: Membawa anak_), `TBR-DEMO02`, `TBR-DEMO05`, `TBR-DEMO06`.
   - **Kuning** "Sudah masuk": `TBR-DEMO04`, `TBR-DEMO08`, `TBR-DEMO12` (dipindai Host Tabur kemarin), atau tiket yang baru saja dipindai.
   - **Merah** "Tidak berlaku": `TBR-DEMO11` (hangus), kode asal-asalan, atau tiket seminar lain.
3. Tanpa kamera: ketik kode atau sebagian nama di **Cari manual**, lalu **Tandai hadir**. Tombol **Batalkan** muncul selama 5 menit untuk panitia yang sama (host/owner kapan saja).
4. Coba sinyal hilang: matikan jaringan (DevTools → Offline), tandai hadir → muncul "Offline · 1 menunggu dikirim"; nyalakan lagi → terkirim otomatis.
5. Buka laman yang sama sebagai Host di perangkat lain: penghitung hadir/total ikut berubah dalam beberapa detik. Host melihat daftar hadir di `/host?tab=kehadiran`.
6. Akun yang tidak ditugaskan (mis. Faiz) yang membuka `/panitia/indahkan-lukamu` diarahkan ke halaman akses ditolak.
7. Setelah host menekan **Tutup seminar**, penugasan Panitia Tabur berakhir otomatis.

Catatan: getar tidak tersedia di iPhone (Safari tidak mendukung). Daftar di tempat (walk-in) belum dibangun (`TODO(produser)`).

## Mengelola acara (host)

Masuk sebagai **Host** → `/host?tab=acara`. Ada tiga tabel: Seminar, Kelas, dan Produk.

- **Seminar baru** atau **Ubah**: isi judul, tema, pembicara, gambar sampul, deskripsi (pisahkan paragraf dengan baris kosong), susunan acara (jam + sesi), tanggal, tempat, kuota, pertanyaan isian tiket (form: jenis jawaban, pilihan, wajib), kelas lanjutan, dan status. Tekan **Simpan** di bilah bawah; laman publik langsung berubah. Draf bisa dipratinjau lewat **Lihat laman** (hanya host).
- **Peserta**: tabel tiket per seminar dengan pencarian nama/kode, filter status, jawaban isian, undangan, dan check-in.
- **Kelas baru** atau **Ubah**: judul, siklus, tema, deskripsi, gambar, harga, tanggal mulai, maks. petani per mentor, kode Kursi Hikmah, status. Pendaftaran tidak bisa dibuka sebelum harga diisi. Tabel **Peserta** kelas menampilkan status, kelompok, mentor, dan jumlah karya; yang belum berkelompok ditandai merah.
- Di HP, tabel bisa digeser ke samping; kolom pertama tetap.

Coba: buat seminar baru dengan satu pertanyaan "Ukuran kaos", buka pendaftaran, lalu masuk sebagai Maryam Baru dan ambil tiketnya. Nama Maryam muncul di tabel Peserta.

## Mengirim pengumuman (host)

Masuk sebagai **Host** → **Obrolan** → `# forum-umum`. Centang **Kirim sebagai pengumuman**, tulis pesannya (kotak teks melebar), lalu **Kirim pengumuman**. Pesan tersemat di atas forum dengan label **Pengumuman**, dan semua peserta kelas, mentor, serta staf forum mendapat notifikasi. Masuk sebagai Nadia → Notifikasi untuk melihatnya. Pesan forum biasa tetap tanpa notifikasi.

## Mengatur kelompok mentor (host)

Masuk sebagai **Host** → `/host?tab=kelompok` → **Atur kelompok** pada kelas.

- **Kelompok dan mentor**: ubah nama, mentor, dan bidang fokus langsung di tabel, lalu **Simpan** di barisnya. Mengganti mentor memindahkan grup dan obrolan pribadi anggota ke mentor baru, dan anggotanya diberi tahu. Kelompok kosong bisa dihapus.
- **Kelompok baru**: nama, mentor, bidang fokus (opsional).
- **Sebaran bidang pekerjaan**: berapa peserta per bidang yang sudah dan belum berkelompok.
- **Pembagian peserta**: setiap petani punya pilihan kelompok. Petani yang belum berkelompok sudah diisi **usulan** sesuai bidang pekerjaannya; periksa, lalu **Simpan pembagian**. Filter **Belum berkelompok** menampilkan yang perlu diatur saja.

Coba: masuk sebagai Ahmad Baru, ambil tiket (bidang Pendidikan), bayar kelas. Di Kelas tampil "Host sedang menyiapkan kelompok mentormu". Masuk sebagai Host: muncul peringatan "1 petani belum berkelompok", dan usulan untuk Ahmad adalah Kelompok 1 (fokus Pendidikan). Simpan, lalu Ahmad mendapat notifikasi dan obrolan dengan Mentor Hasan.

Owner yang mencoba menurunkan peran Mentor Yusuf akan diminta menunggu host mengganti mentor Kelompok 3 dulu.

## Fase kelas (host) dan ruang kelas (peserta)

Kelas contoh **Indahkan Lukamu** sedang di **Fase 5 · Kurasi**.

- **Host** → `/host?tab=kelompok` (tab **Kelas berjalan**) → **Fase kelas**. Tampil alur fase, fase sekarang (hari ke-berapa dari target), daftar periksa sebelum lanjut, tombol **Lanjut ke …** (mengirim pengumuman otomatis ke forum) dan **Mundur ke …** (bila salah tekan; tanpa pengumuman), tabel **Penyelesaian fase** (berapa peserta per kelompok sudah menyelesaikan tugas fase ini, plus saran menahan bila target terlewati dan kurang dari separuh selesai), "Pekan ke-N dari patokan 8 pekan", serta tabel riwayat. Kelas berpatokan 8 pekan; host boleh menahan fase dengan tidak melanjutkannya. Panen terjadi sendiri saat Ustadz Budi menekan Tetapkan.
- **Peserta** (mis. Nadia) → **Kelas** → Indahkan Lukamu: ruang kelas berisi fase sekarang, tombol yang relevan (forum, grup, mentor, Kursi Hikmah, rapor), kelompok dan mentornya. Fase yang sudah lewat bisa dibuka lagi; fase berikutnya terkunci.
- **Kursi Hikmah tiruan** mengikuti fase: video sejak Fase 2, live sejak Fase 3, ide di Fase 4a–4b, karya hanya di Fase 4b.
- **Obrolan** di Fase 2: forum dan grup hanya-baca bagi petani; obrolan pribadi dengan mentor tetap terbuka.
- **Mentor**: Kirim ke pengampu aktif hanya di Fase Kurasi dan setelah semua karya kelompok ditandai diperiksa.

Coba: sebagai Host, **Mundur ke Fase 4b · Menulis karya**. Masuk sebagai Nadia → Kursi Hikmah tiruan → kumpulkan karya. Kembali sebagai Host → **Lanjut ke Fase 5 · Kurasi** (pengumuman muncul di forum). Sebagai Mentor Hasan: tandai semua karya diperiksa, lalu kirim.

## Pertanyaan Live (Fase 3)

Ruang khusus pertanyaan untuk sesi live, terpisah dari forum: `/kelas/indahkan-lukamu/pertanyaan`. Data contoh berisi pertanyaan dari sesi live yang sudah lewat (ruang tertutup, sebagian sudah dibahas).

Coba satu putaran:

1. **Host** → Fase kelas → **Mundur** tiga kali sampai **Fase 3 · Sesi live** → **Buka Pertanyaan Live** → **Buka lagi pertanyaan**.
2. **Nadia** → Kelas → **Pertanyaan Live** → tulis pertanyaan (maks. 3).
3. **Rafi** → buka ruang yang sama → **+1 Saya juga** pada pertanyaan Nadia.
4. **Mentor Hasan** (ada ajakan di `/mentor`) atau **Host** → **Live dimulai: tutup pertanyaan**. Tabel urut dari +1 terbanyak; **Sembunyikan** untuk pertanyaan yang tidak pantas.
5. **Host** atau **Ustadz Budi** (ajakan di `/pengampu`) → **Tandai dibahas**. Nadia mendapat notifikasi "Pertanyaanmu dibahas".

## Menulis karya (Fase 4a–4b)

1. **Host** → Fase kelas → **Mundur** sampai **Fase 4b · Menulis karya**.
2. **Nadia** → Kelas → **Kursi Hikmah** → form karya sudah terisi ayat dan bidang dari idenya. **Unggah berkas** Word atau .txt → isinya masuk ke kotak isi. PDF hanya dilampirkan (isi tetap ditempel).
3. **Nadia** → Kelas → **Meja mentor** → tanya seputar menulis. Semua mentor kelas mendapat notifikasi; balasan siapa pun memberi tahu Nadia. Di luar Fase 4a–4b petani hanya membaca.
4. **Mentor** → `/mentor` → tautan **Berkas asli** di samping karya; juga di laman karya (**Unduh berkas asli**).
5. Karya di luar kelas (Kebun → Tulis karya) juga bisa mengunggah berkas.

## Kurasi (Fase 5)

- **Mentor Hasan** → `/mentor`: Kelompok 1 tampil paling atas dalam tabel. Kotak **Sebelum kirim ke pengampu** menunjukkan syarat yang belum terpenuhi (karya belum diperiksa, catatan rapor kurang).
- **Ustadz Budi** → `/pengampu`: tabel kelompok menunjukkan siapa yang sudah mengirim dan kapan. Tombol **Tetapkan** menjelaskan sedang menunggu kelompok mana; bila semua terkirim, Tetapkan meminta konfirmasi.
- Contoh rapor Siklus Perintis kini berisi catatan mentor (mis. Nadia → `/rapor/siklus-perintis`).

## Jam demo (memajukan waktu)

Owner → `/owner?tab=sistem` → **Jam demo**: isi jumlah hari (1–60) lalu **Majukan waktu**. Semua tanggal di data demo bergeser seolah hari-hari itu sudah berlalu, lalu tugas harian langsung dijalankan:

- pengingat seminar H-1
- antrean coba ulang Kursi Hikmah
- karya mandiri yang 7 hari belum diperiksa pindah ke antrean bersama
- ajakan menulis setelah 14 hari
- pekerja kebun tertidur bila pemiliknya 14 hari tidak berkunjung

Contoh: majukan 8 hari, lalu buka `/mentor` sebagai Mentor Hasan. Karya Rafi "Doa di Ujung Malam" pindah ke Antrean bersama. **Reset data demo** mengembalikan jam ke 0. Fitur ini hanya ada di mode demo.

## Peta alur acara

`docs/alur-acara-peta.md` memetakan satu Siklus Panen (Fase 0–5) per peran ke rute, event, dan notifikasi, beserta yang belum ada. Simulator satu siklus (`pnpm test:simulasi`) dibangun setelah fitur pengelola acara, kelompok, dan pengumuman selesai.

## Mencoba Tabur Amal Club

1. Buka `/amal-club`. Tampil dua program contoh (Asrama Putra, Madrasah Al-Fatih) lengkap dengan target, terkumpul, persen, bilah milestone, dan tombol **Beramal Sekarang**. Program draf (Sumur Desa) tidak tampil.
2. Buka detail program, lalu buka tab kedua dan tekan **Beramal Sekarang**. Kamu dialihkan ke **fundraiser tiruan Tarahum** (`/demo/tarahum/FR-DEMO-ASRAMA`).
3. Pilih nominal, lalu tekan **Bayar (tiruan)**. Dalam ≤ 10 detik, angka di tab pertama bertambah tanpa muat ulang. **Simulasikan gagal** tidak mengubah angka. Hapus centang izin, dan donatur tampil sebagai "Hamba Allah".
4. Masuk sebagai **Host**, buka `/host?tab=amal`. Ubah program atau buat program baru (link + ID fundraiser Tarahum, milestone `Nama | nominal` per baris, status Tampil).
5. Webhook sungguhan: `POST /api/integrations/tarahum/transaksi` dengan kontrak usulan v0 (`docs/integrasi-tarahum.md`). Tanpa tanda tangan yang sah, jawabannya 401.

## Skenario yang bisa dicoba

| Tahap | Fitur                                                                                                                                                                                                                                                         | Rute                                                                                                                               | Akun                                |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| M1    | Login demo, ganti peran; menu 5 tab (Beranda, Kelas, Kebun, Obrolan, Akun); Akun berisi tiket, rapor, profil, pengaturan + satu tautan Dashboard                                                                                                              | `/masuk`, `/akun`, `/dashboard`                                                                                                    | semua                               |
| M2–M3 | Tiket 4 langkah, profil tidak diminta ulang, sedekah + akad, bayar tiruan, e-tiket QR, undangan khusus                                                                                                                                                        | `/seminar/indahkan-lukamu` → `/demo/bayar/…` → `/tiket/…`                                                                          | Ahmad/Maryam                        |
| M2    | **Laman panitia**: kamera menyala sendiri, scan QR e-tiket → layar hijau/kuning/merah + getar & bunyi; cari manual + "Tandai hadir"; batalkan ≤ 5 menit; penghitung hadir/total realtime; offline tetap jalan ("Offline · N menunggu dikirim")                | `/panitia` → `/panitia/indahkan-lukamu`                                                                                            | Panitia, Host, Owner                |
| M2    | Host: tab **Panitia** (cari akun, tambah/cabut) dan **Kehadiran** (daftar hadir realtime, kebutuhan khusus, pertanyaan untuk Ustadz Budi, tutup seminar → tiket hangus)                                                                                       | `/host?tab=panitia`, `/host?tab=kehadiran`                                                                                         | Host                                |
| M2    | Isian tiket baru (sumber + "Lainnya", pernah kajian, pekerjaan, pertanyaan, kebutuhan khusus); pertanyaan & kebutuhan khusus di tab Kehadiran                                                                                                                 | `/seminar/indahkan-lukamu`, `/host?tab=pertanyaan`                                                                                 | Ahmad, Host                         |
| M4    | Checkout dengan 2 persetujuan → bayar tiruan → kelas terbuka → halaman peralihan → tiruan Kursi Hikmah                                                                                                                                                        | `/kelas/indahkan-lukamu`                                                                                                           | Ahmad/Maryam                        |
| M4    | Kursi Hikmah gagal → antrean → buka akses manual                                                                                                                                                                                                              | Owner: `/owner?tab=sistem` nyalakan "Simulasikan Kursi Hikmah gagal", lalu beli kelas sebagai Maryam, lalu Host: `/host?tab=akses` | Owner, Maryam, Host                 |
| M4/M6 | Laman kelas meniru Kursi Hikmah (Langkahmu, Materi kelas, Sharing session). Klik video untuk tandai ditonton, hadir live, kirim ide, kumpulkan karya (judul, isi, ayat, bidang, cara tanam) → pohon baru; ubah tahap di "Kontrol demo"                        | `/demo/kursi-hikmah/indahkan-lukamu`                                                                                               | petani berkelas                     |
| M5    | Obrolan campur (tidak dipisah ikhwan/akhwat): forum, grup mentor, DM, balas/sematkan/hapus/lapor, belum dibaca, panel melayang, layar penuh, embed                                                                                                            | `/chat`, `/embed/chat`                                                                                                             | semua                               |
| M5    | PWA: manifest, service worker (build produksi), izin notifikasi setelah kelas terbuka, panduan iOS                                                                                                                                                            | `/akun`, `/kelas/…/masuk`                                                                                                          | semua                               |
| M6    | Kebun 3D low poly (lahan di tengah hutan, gunung batu, sungai; cahaya pagi, rumput halus, saung jerami, awan kapas; kamera tetap, zoom dan geser terbatas; Beranda hanya teaser "Lihat kebunku"): klik pohon → kartu (benih, jenis, cara tanam, status, baca) | `/kebun`                                                                                                                           | Faiz                                |
| M6    | Lahan penuh (12/12) → banner + "Perluas lahan"; "Tulis karya" saat penuh → dialog "Lahanmu penuh" → perluas → formulir                                                                                                                                        | `/kebun`                                                                                                                           | Faiz                                |
| M6    | Tulis karya di luar kelas → pohon tumbuh dengan lencana jam pasir                                                                                                                                                                                             | `/kebun`                                                                                                                           | Faiz, petani yang pernah ikut kelas |
| M6    | Buah perak dan emas (berkedip), lencana perak/emas                                                                                                                                                                                                            | `/kebun`                                                                                                                           | Faiz                                |
| M6    | Pekerja kebun 3D: berjalan, mencangkul, menyiram; tidur di saung bila 14 hari tak dikunjungi; bangun saat pemilik datang                                                                                                                                      | `/kebun/nadia` (pengunjung: tidur); masuk sebagai Nadia → `/kebun`                                                                 | Nadia                               |
| M6    | Kebun teman: hanya pohon yang sudah diperiksa; minta izin mencicipi; kebun privat                                                                                                                                                                             | `/kebun/faiz`                                                                                                                      | Nadia                               |
| M6    | Panen Terbaik: 5 karya emas siklus terakhir, tanpa skor                                                                                                                                                                                                       | `/panen-terbaik`                                                                                                                   | semua                               |
| M6    | Cadangan 2D (bila WebGL tidak ada): aset bisa ditukar lewat `public/kebun/<kunci>.png` (lihat `docs/aset.md`)                                                                                                                                                 | –                                                                                                                                  | tim desain                          |
| M6/M7 | Antrean karya mandiri: tab "Untukku" (karya Rafi) dan "Antrean bersama" (karya Bilal, 9 hari) + "Ambil"                                                                                                                                                       | `/mentor`                                                                                                                          | Mentor Hasan, Mentor Yusuf          |
| M6/M7 | Host memindahkan karya mandiri ke mentor tertentu                                                                                                                                                                                                             | `/host?tab=karya`                                                                                                                  | Host                                |
| M7    | Mentor pilih ≤ 10 + catatan wajib + kirim (terkunci); pengampu ≤ 5 + tetapkan; rapor terbit + notifikasi                                                                                                                                                      | `/mentor`, `/pengampu`, `/rapor/indahkan-lukamu`                                                                                   | Mentor Hasan, Ustadz Budi, petani   |
| M8    | KPI dari `events`, ekspor CSV per seminar/kelas (tanpa isi karya), log kejadian, atur peran; **Amal Club** (program pilihan host, Beramal Sekarang → fundraiser Tarahum tiruan, progres otomatis); toko pre-order                                             | `/owner?tab=ekspor`, `/amal-club`, `/toko`                                                                                         | Owner, petani                       |

## Tes

- `pnpm test:simulasi` — simulator satu siklus kelas baru (tujuh peran, ±1 menit). Temuan di `docs/temuan-simulasi.md`.

- `pnpm test` — 114 tes Vitest: panitia diberi tahu sekali saat ditugaskan; kerapian (nama panggilan tanpa sapaan peran, Panen Terbaik menyebut jumlah karya emas, petunjuk isian tiket yang kurang); tutup seminar memberi tahu (yang hadir diajak ke kelas lanjutan, yang hangus diberi tahu, yang sudah terdaftar tidak diajak); pengampu diberi tahu saat kelompok dikirim; kurasi (seed: semua petani di kelas yang sudah ditetapkan punya catatan rapor; tabel pengampu membawa tanggal kirim dan jumlah pilihan mentor per kelompok); fase menulis (jenis berkas dicek dari isi, Word/txt diambil teksnya, PDF lampiran, batas ukuran, unduh hanya penulis dan pembaca rapor, webhook menautkan berkas milik penulis saja, karya mandiri dengan berkas, form karya terisi dari ide, Meja mentor: petani menulis hanya di Fase 4, semua mentor diberi tahu, penanya diberi tahu saat dibalas, pengampu membaca, forum + Meja dibuat sekali untuk kelas baru); Pertanyaan Live (siapa yang boleh masuk, bertanya, +1 idempoten dan bukan milik sendiri, kuota, tarik, sembunyikan, tutup saat live, tandai dibahas + notifikasi, hanya-baca di luar Fase 3, tersembunyi sebelum Fase 3); fase kelas (penyelesaian fase per kelompok, pekan ke-N dari patokan 8, seed Kurasi + riwayat, mundur tercatat tanpa pengumuman, lanjut dengan pengumuman tersemat, Panen hanya lewat pengampu, kirim/tetapkan hanya saat Kurasi, daftar periksa Perkenalan, forum dan grup hanya-baca di Fase 2 sementara DM dan mentor tetap menulis); pengumuman (tersemat + berlabel, notifikasi ke semua peserta terbuka dan mentor, bukan ke penulis; pesan forum biasa tanpa push; petani, mentor, dan kanal grup ditolak); kelompok mentor (usulan per bidang, petani terbuka tanpa kelompok → host menempatkan → grup + DM + notifikasi, pindah kelompok memindah DM, kapasitas dan kelompok terkunci ditolak, ganti mentor, owner tidak bisa menurunkan mentor aktif, mantan mentor kehilangan hak grup, hapus hanya bila kosong); pengelola acara (validasi isian tiket, waktu WIB, buat/ubah seminar, kuota tidak di bawah tiket terbit, seminar selesai tetap selesai, harga wajib untuk membuka kelas, checkout ditolak bila tutup/tanpa harga, seminar utama Beranda, validasi gambar); jam demo (geser waktu + tugas harian, hanya mode demo); Amal Club (tanda tangan webhook Tarahum sah/salah/kedaluwarsa, isi tidak sesuai kontrak, identitas donatur dibuang tanpa izin, idempoten, hanya berhasil yang dihitung, refund mengurangi, nominal berubah → 409, fundraiser belum terdaftar → ditautkan, validasi link & milestone, rute webhook 200/401/422); tanda tangan Midtrans & HMAC, hak akses, aturan kurasi, aturan kebun (lahan, perluasan, pekerja tidur, notifikasi 14 hari, antrean bersama 7 hari, visibilitas, award), isian tiket baru, CSV, dan alur integrasi di basis data uji (tiket, sedekah, checkout → enrollment, antrean + akses manual, karya → pohon, pemeriksaan, lahan penuh → perluas, award + Panen Terbaik, antrean karya mandiri + Ambil + pindah host, ekspor CSV tanpa isi karya, check-in/hangus) serta laman panitia (hak akses, privasi data, hijau/kuning/merah, idempoten, pindaian offline paling awal menang, batal 5 menit, penugasan berakhir saat seminar ditutup).
- `pnpm test:e2e` — Playwright (27 tes): dashboard mentor menampilkan daftar syarat kirim, pengampu memilih dari tabel dan menetapkan dengan konfirmasi, dashboard mentor dan pengampu di 360 px; alur utama kini menyertakan form karya terisi dari ide, unggah berkas Word mengisi isi karya, tautan Meja mentor di Fase 4b, dan tautan Berkas asli di dashboard mentor; Pertanyaan Live (host mundur ke Sesi live, Nadia bertanya, Rafi +1, host menutup dan menandai dibahas, Nadia diberi tahu); ruang kelas peserta mengikuti fase (buka lagi fase lampau, fase berikutnya terkunci, KH tiruan menutup karya saat Kurasi); panel Fase kelas host; alur utama kini host mundur ke Menulis karya → Ahmad menulis → host lanjut ke Kurasi → mentor memeriksa semua karya lalu kirim; ruang kelas di 360 px; host mengirim pengumuman di forum → petani menerima notifikasi dan melihat label; host membuat kelompok, mengganti mentor, menghapus kelompok kosong, owner diminta pengganti dulu; alur utama kini menyertakan host menempatkan Ahmad lewat usulan; host membuat seminar lengkap (gambar, susunan acara, pertanyaan baru) → petani mengambil tiket → muncul di tabel peserta, isian tidak hilang saat simpan gagal; kebun 3D low poly dimuat tanpa error; simpan di editor acara host tanpa banjir request (regresi lag); Amal Club (daftar program, Beramal Sekarang → fundraiser tiruan → gagal tidak berubah, berhasil → angka bertambah tanpa muat ulang, host membuat program); laman panitia dengan kamera palsu (scan sah → hijau, scan ulang → kuning, tiket hangus → merah), cari manual + batal, offline → antre → terkirim, bukan panitia ditolak, tab Panitia & Kehadiran host; alur tiket (isian baru) → kelas → ide → karya → kurasi → rapor; kebun penuh → perluas → tulis karya; kebun teman; menu 5 tab + Dashboard + unduh CSV; pertanyaan & kebutuhan khusus di host; antrean mentor "Ambil"; audit akses; semua halaman utama, editor acara, dan kelompok host di 360 px.

## Langkah berikutnya

1. Bila nanti butuh domain sendiri (mis. `staging.tabur.id`), tambahkan di Vercel lalu perbarui `APP_URL`.
2. Tunggu spesifikasi Thālib & kontrak Kursi Hikmah (lihat `TODO(kursi-hikmah)` di kode).
3. Keputusan produser yang ditandai `TODO(produser)`.
