# Spesifikasi Web Tabur · Build Demo v0.1

Pemilik: Produser Tabur (Media2Mimbar) · Status: draf, 2 Desember 2026 · Alamat produksi: `tabur.id`

Dokumen ini adalah pegangan untuk membangun Web Tabur dengan Claude Code. Acuan konsep: **Master Web Tabur** (`reference/master-web-dan-simulasi.html`, bagian 1–14) dan simulasinya (bagian 15). Bila ada beda antara simulasi dan dokumen ini, **dokumen ini yang berlaku**.

---

## 1. Tujuan tahap ini

Membangun **versi demo yang benar-benar berjalan** di server staging, supaya semua tim (produser, executive, marketing, event, mentor, Kursi Hikmah, Tarahum) bisa mencoba seluruh alur dengan akun sungguhan di basis data sungguhan.

Prinsip tahap demo:

1. **Semua halaman bisa dicoba dari ujung ke ujung.** Tidak ada tombol mati.
2. **Integrasi luar memakai adapter dengan implementasi tiruan (mock).** Thālib, Midtrans, Kursi Hikmah, Tarahum, dan web push masing-masing punya antarmuka (interface) dan dua implementasi: `mock` dan `real`. Pilihannya lewat variabel lingkungan. Demo memakai `mock`. Midtrans boleh memakai `sandbox`.
3. **Mode demo:** pengunjung bisa masuk sebagai peran apa pun lewat pemilih peran, dan ada tombol "Reset data demo".
4. **Tidak memakai data pribadi asli** di staging.

Di luar cakupan tahap ini (non-goals): aplikasi Qur’an untuk tadabbur, kelas on demand, integrasi real Thālib dan Kursi Hikmah (menunggu spesifikasi mereka), pembagian hasil.

---

## 2. Konsep inti (wajib dipahami sebelum menulis kode)

**Satu kartu, dua gedung.**

- **Gedung Tabur (`tabur.id`, aplikasi ini):** tiket seminar + sedekah, pembayaran kelas, Kebun Tabur, Tabur Amal Club, toko pre-order, chat box, dashboard mentor/pengampu/host/owner, rapor.
- **Gedung Kursi Hikmah (sistem terpisah milik mitra):** ruang kelas (video, live, pengumpulan ide dan karya) dan pemegang akun **Thālib**.
- **Akun Thālib:** akun induk ekosistem, seperti akun Google. Pengguna bisa masuk dari Tabur, tetapi basis data identitas ada di Kursi Hikmah. Tabur menyimpan salinan profil yang dibutuhkan dan `thalib_id`.
- **Kelas Tabur hanya dijual di tabur.id** dan tidak tampil di katalog Kursi Hikmah. Setelah pembayaran terkonfirmasi, Tabur memberi tahu Kursi Hikmah, lalu Kursi Hikmah membuka kelas.
- **Data kelas dikirim langsung** dari Kursi Hikmah ke Tabur: video yang sedang disimak, tahap kelas, semua status peserta, ide, dan karya.
- **Chat box** dibangun sendiri di Tabur dan ditampilkan juga di Kursi Hikmah (embed). Acuannya Discord.

**Bahasa metafora** (dari Kamus Metafora Tabur):

| Istilah sistem | Istilah tampilan | Status |
| --- | --- | --- |
| Peserta | Petani | Tetap |
| Ayat yang dipilih di tahap ide | Benih | Tetap |
| Bidang ilmu ayat | Jenis benih (mis. pendidikan = kurma) | Daftar menyusul |
| Metode tadabbur | Cara tanam | Tetap |
| Karya yang dikumpulkan | Pohon yang berbuah (satu karya, satu pohon) | Tetap |
| Metodologi yang dipakai | Cara tanam (boleh lebih dari satu per karya) | Tetap |
| Kurasi: 10 besar mentor / 5 terbaik pengampu | Buah perak / buah emas | Tetap |
| Membaca karya peserta lain | Mencicipi buah (dengan izin) | Tetap |
| Siklus belajar 8 pekan | Siklus Panen | Tetap |
| Kebun pengguna yang belum ikut kelas | Lahan kosong | Tetap |

Semua teks tampilan diambil dari satu berkas kamus (`src/content/kamus.ts`), bukan ditulis langsung di komponen, supaya istilah bisa diganti di satu tempat.

---

## 3. Stack yang disarankan

Boleh diganti bila tim web punya alasan kuat; catat alasannya di `docs/keputusan.md`.

| Lapisan | Pilihan |
| --- | --- |
| Framework | Next.js (App Router) + TypeScript, mode `strict` |
| Gaya | Tailwind CSS dengan token di bagian 13 |
| Basis data | PostgreSQL (Supabase) + Drizzle ORM, migrasi tersimpan di repo |
| Autentikasi | Auth.js dengan provider `thalib` (OIDC, real) dan `demo` (mock) |
| Realtime chat | Supabase Realtime (atau Pusher bila lebih cocok) |
| Pembayaran | Midtrans Snap: dua akun merchant (Media2Mimbar untuk kelas, Tarahum untuk sedekah) |
| PWA dan notifikasi | Web App Manifest + Service Worker + Web Push (VAPID) |
| Grafik kebun | Three.js + @react-three/fiber, 3D low poly prosedural (bagian 9.2); cadangan grid isometrik 2D (SVG) |
| Tes | Vitest untuk logika, Playwright untuk alur utama |
| Deploy | Vercel (staging) |

Struktur folder yang disarankan:

```
src/
  app/                 # rute (lihat bagian 5)
  components/          # UI umum
  features/            # tiket, kelas, kebun, chat, kurasi, amal, toko, analitik
  integrations/        # adapter: thalib, kursi-hikmah, midtrans, tarahum, push
    <nama>/types.ts    # interface
    <nama>/mock.ts
    <nama>/real.ts
  content/kamus.ts     # semua istilah tampilan
  config/kebun.ts      # aturan game yang bisa diubah (bagian 9)
  db/schema.ts         # skema Drizzle
  lib/analytics.ts     # track() (bagian 8)
docs/keputusan.md
```

---

## 4. Peran dan hak akses

Satu pengguna punya satu peran utama. Owner bisa mengubah peran.

| Kemampuan | Petani | Mentor | Pengampu | Host | Owner |
| --- | --- | --- | --- | --- | --- |
| Tiket, kelas, kebun, rapor sendiri | ✓ | ✓ | ✓ | ✓ | ✓ |
| Chat forum umum | tulis | tulis | tulis | tulis + moderasi | tulis + moderasi |
| Grup mentor | anggota | pemilik grup | baca | baca + moderasi | baca |
| Chat pribadi | ke mentornya | ke petani kelompoknya | – | – | – |
| Dashboard mentor (pilih 10, catatan rapor) | – | kelompoknya | – | baca | baca |
| Dashboard pengampu (pilih 5) | – | – | ✓ | baca | baca |
| Konten, check-in seminar, buka akses kelas manual | – | – | – | ✓ | ✓ |
| Dashboard analitik, atur peran, pengaturan sistem | – | – | – | – | ✓ |

Semua pengecekan hak akses dilakukan di server (route handler / server action), bukan hanya menyembunyikan tombol.

---

## 5. Halaman dan rute

### Publik dan petani

| Rute | Isi | Catatan |
| --- | --- | --- |
| `/` | Beranda: hero Siklus Panen aktif, 3 langkah (Menabur, Memupuk, Membesarkan), teaser kebun (gambar statis + tombol "Lihat kebunku"), Amal Club, toko | |
| `/masuk` | Tombol "Masuk dengan Thālib" | Mode demo: daftar akun demo per peran |
| `/seminar/[slug]` | Detail seminar + alur tiket 4 langkah: pilih seminar → lengkapi tiket → sedekah → konfirmasi | Lihat bagian 6.1 |
| `/tiket/[id]` | E-tiket dengan QR, status (aktif/hadir/hangus), info undangan khusus bila bersedekah | |
| `/kelas` | Katalog kelas Tabur | Harga boleh kosong → tampil "Harga menyusul" |
| `/kelas/[slug]` | Detail, alur 8 pekan, checkout | Lihat bagian 6.2 |
| `/kelas/[slug]/masuk` | Halaman peralihan "Kamu memasuki Kursi Hikmah, ruang belajar Tabur", lalu redirect ke URL kelas Kursi Hikmah | Mode demo: redirect ke `/demo/kursi-hikmah/[slug]` |
| `/kebun` | Kebun sendiri: lahan, benih, tanaman, buah | Bagian 9 |
| `/kebun/[username]` | Kebun petani lain: judul buah + minta izin mencicipi | Fase 3, tetap dibangun di demo |
| `/panen-terbaik` | **Panen Terbaik**: 5 karya emas siklus terakhir, tanpa skor | |
| `/rapor/[kelas]` | Rapor: catatan mentor, status kurasi, ringkasan kebun dan kegiatan | |
| `/amal-club` | Daftar program wakaf pilihan host: nama, deskripsi, target, terkumpul, persen, bilah milestone, "Beramal Sekarang" | Bagian 7.4 |
| `/amal-club/[slug]` | Detail program: milestone, donatur terbaru (nama hanya bila diizinkan); `/amal-club/[slug]/beramal` mengalihkan ke fundraiser Tarahum | Mode demo: `/demo/tarahum/[fundraiserId]` |
| `/toko` | Produk pre-order | |
| `/akun` | Profil dari Thālib (baca saja), status di dua gedung, persetujuan data, pengaturan notifikasi | |
| `/chat` | Chat box layar penuh (di halaman lain tampil sebagai panel melayang) | |

### Navigasi

Prinsipnya: **menu memakai kata biasa, metafora dipakai di dalam halaman.** Semua label diambil dari `kamus.ts`.

Menu bawah di HP (di desktop menjadi menu atas), lima tab:

| Tab | Isi |
| --- | --- |
| Beranda | Siklus Panen aktif, seminar, Amal Club, toko |
| Kelas | Katalog, kelas saya, tombol masuk ke Kursi Hikmah |
| Kebun | Kebunku, kunjungi teman, Panen Terbaik |
| Obrolan | Forum, grup mentor, chat pribadi (`/chat`) |
| Akun | Tiket saya, rapor, profil, pengaturan |

Nama halaman lain: **Panen Terbaik** (`/panen-terbaik`), **Rapor**, **Toko**, dan **Amal Club** (nama sementara, menunggu diskusi dengan tim Tarahum). Dashboard mentor, pengampu, host, dan owner muncul sebagai satu tautan "Dashboard" di menu Akun, sesuai peran.

### Dashboard

| Rute | Peran |
| --- | --- |
| `/mentor` | Mentor: karya kelompok, pilih ≤ 10, catatan rapor wajib per petani, kirim ke pengampu; antrean pemeriksaan karya di luar kelas (tab "Untukku" dan "Antrean bersama") |
| `/pengampu` | Pengampu: karya pilihan semua mentor, pilih ≤ 5, tetapkan |
| `/host` | Host: kelola seminar/kelas/produk, check-in tiket (scan QR atau ketik kode), buka akses kelas manual, moderasi forum |
| `/owner` | Owner: KPI, ekspor data peserta (CSV), log kejadian, atur peran |

### Tiruan Kursi Hikmah (hanya mode demo)

`/demo/kursi-hikmah/[slug]` meniru ruang kelas: tandai video disimak (dengan progres %), hadir live, kirim ide (pilih ayat + bidang ilmu), kumpulkan karya (judul, isi, ayat, bidang ilmu, dan cara tanam). Setiap aksi **memanggil webhook Tabur yang sama** dengan yang nanti dipakai Kursi Hikmah sungguhan (bagian 7.2), sehingga jalur datanya ikut teruji. Tampilannya meniru laman kelas Kursi Hikmah (disepakati 3 Desember, keputusan #76): header putih, pita judul dengan chip "Ruang Belajar Mentorship", kartu langkah aktif dengan bilah "Tahap n dari 5", "Materi kelas" per modul, "Langkahmu" (lengkapi identitas, tonton video, tulis karya, review mentor, terbit & sertifikat), dan "Sharing session"; ditambah lencana "Kelas Tabur", saran "kelas lain dari Kursi Hikmah", dan kotak "Kontrol demo".

---

## 6. Alur utama

### 6.1 Tiket seminar dan sedekah

1. Pengguna harus masuk (Thālib). Data akun **tidak diminta ulang**: nama, email, WhatsApp, jenis kelamin, tanggal lahir, kota ditampilkan dari profil sebagai kartu baca saja.
2. Isian khusus tiket (disepakati 3 Desember; disimpan di `seminars.ticket_fields` sehingga host bisa mengubahnya tanpa kode):
    - **Tahu Tabur dari mana** (wajib): Instagram, YouTube, teman, komunitas, lainnya (isian bebas). Dipakai untuk KPI kanal marketing.
    - **Pernah ikut kajian Ustadz Budi** (wajib): belum, kadang, rutin. Bahan rekap internal tim.
    - **Pekerjaan atau bidang** (opsional, isian bebas). Bahan rekap internal tim.
    - **Pertanyaan untuk Ustadz Budi** (opsional, isian panjang). Muncul sebagai daftar di dashboard host untuk sesi dialektika.
    - **Kebutuhan khusus** (opsional): kursi roda, membawa anak, lainnya. Muncul di daftar check-in untuk tim event.
    - Centang wajib "Saya paham tiket hangus jika tidak hadir di hari H".
    - Tidak ada isian persetujuan dokumentasi.
3. Sedekah opsional: pilihan nominal + "Nanti saja". Tampilkan akad: *"Sedekah ini untuk menunjang kebutuhan pendidikan di Madrasah Al-Fatih, disalurkan melalui Tarahum."* Pembayaran lewat **Midtrans milik Tarahum** (adapter `payments.tarahum`).
4. Tiket terbit langsung bila tanpa sedekah. Bila dengan sedekah, tiket terbit setelah status sedekah `paid` (atau tiket terbit dulu dan sedekah dicatat terpisah; pilih yang pertama untuk demo, catat di `docs/keputusan.md`).
5. Pemberi sedekah ditandai `invite_eligible = true` untuk undangan khusus pertemuan berikutnya.
6. Hari H: host check-in lewat QR/kode → status `hadir`. Setelah seminar ditutup (aksi host atau terjadwal), semua tiket `aktif` menjadi `hangus`.
7. Satu pengguna satu tiket per seminar. Kuota per seminar; bila penuh, tombol daftar nonaktif.

### 6.1a Laman panitia

Check-in seminar dilakukan di **laman panitia**, bukan di dashboard host.

**Konsep**

- Panitia **bukan peran utama**, melainkan penugasan per seminar. Host bisa menugaskan akun mana pun (staf, relawan, petani) sebagai panitia seminar tertentu. Penugasan berakhir otomatis saat seminar ditutup (status `selesai`).
- Host dan owner tetap bisa membuka laman panitia untuk seminar mana pun.

**Data**

- Tabel baru `seminar_staff(seminar_id, user_id, added_by, created_at)`, `unique(seminar_id, user_id)`.
- Tabel `tickets` ditambah kolom `checked_in_by` (boleh kosong).
- Semua pengecekan hak akses di server.

**Rute**

- `/panitia`: daftar seminar tempat user ditugaskan (yang belum ditutup). Kalau hanya satu, langsung dibuka.
- `/panitia/[seminar]`: laman scan.

**Laman scan** (desain untuk HP, satu tangan, tombol besar)

1. Kamera terbuka otomatis dan membaca QR e-tiket terus-menerus, tanpa tombol.
2. Hasil scan tampil layar penuh 2–3 detik, dengan getar dan bunyi:
   - **Hijau** "Silakan masuk" + nama peserta. Status tiket langsung jadi `hadir`.
   - **Kuning** "Sudah masuk" + jam dan nama panitia yang memindai sebelumnya.
   - **Merah** "Tidak berlaku": tiket hangus, tiket seminar lain, atau kode tidak dikenal.
   - Penanda tambahan bila ada: "Undangan khusus" (tiket dengan sedekah) dan kebutuhan khusus dari isian tiket.
3. Cari manual: ketik kode tiket atau sebagian nama, pilih dari daftar, tekan "Tandai hadir".
4. Batalkan check-in: oleh panitia yang sama dalam 5 menit, atau oleh host kapan saja.
5. Penghitung di atas layar: hadir / total tiket, realtime dari semua HP panitia.
6. Sinyal lemah: saat laman dibuka, daftar tiket seminar itu disimpan di HP. Kalau offline, scan tetap jalan, hasilnya diantrekan lalu dikirim saat online. Jika dua panitia memindai tiket yang sama saat offline, yang tercatat pindaian paling awal. Tampilkan penanda "Offline · N menunggu dikirim".
7. Privasi: laman panitia hanya menampilkan nama, kode tiket, dan penanda di atas. Email, WhatsApp, tanggal lahir, dan jawaban isian lain tidak ditampilkan.

**Dashboard host** (tambahan)

- Tab "Panitia" per seminar: tambah panitia (cari akun dengan nama/email) dan cabut panitia.
- Tab "Kehadiran" per seminar: daftar hadir realtime, plus daftar "Pertanyaan untuk Ustadz Budi" dari isian tiket.

**Analitik**

- `track('ticket.checked_in', { seminarId, staffId })` dan `track('ticket.checkin_undone', { seminarId, staffId })`.

**Data demo**

- 1 akun demo "Panitia" yang ditugaskan di seminar contoh dan muncul di pemilih akun demo.
- Beberapa tiket contoh berstatus aktif, satu sudah hadir, satu hangus, supaya ketiga warna bisa dicoba.

**Belum diputuskan**

- Daftar di tempat (walk-in): belum dibangun, ditandai `TODO(produser)`.

### 6.2 Pembayaran kelas

1. Checkout di `/kelas/[slug]`: metode lewat Midtrans Snap (akun Media2Mimbar).
2. Dua centang wajib sebelum bayar: "Saya paham kelas tidak dapat di-refund" dan "Selama tergabung di program Tabur, data kelas saya masuk analitik Web Tabur". Simpan sebagai `consents`.
3. Harga kosong (`null`) → tombol bayar nonaktif dengan label "Harga menyusul". Di mode demo boleh memakai harga contoh dari seed.
4. Notifikasi Midtrans masuk ke `/api/payments/midtrans/notify`. Verifikasi `signature_key` (SHA-512 dari `order_id + status_code + gross_amount + server_key`). Idempoten berdasarkan `order_id`.
5. Status `paid` → buat `enrollment` (status `menunggu_kh`) → panggil `kursiHikmah.openEnrollment()` → setelah berhasil, status `terbuka`, masukkan ke grup mentor (pembagian merata, maks 50 per mentor), kirim notifikasi "Kelas sudah terbuka".
6. Bila pemanggilan ke Kursi Hikmah gagal: coba ulang dengan antrean (backoff), dan host bisa menekan "Buka akses manual".
7. Tidak ada alur refund.

### 6.3 Belajar dan data langsung

Kursi Hikmah mengirim kejadian ke webhook Tabur (bagian 7.2). Tabur menyimpan ke `class_activity`, memperbarui `enrollments.stage`, dan memicu efek: karya → pohon baru di kebun (bagian 9). Tampilkan status langsung di akun dan rapor.

### 6.4 Kurasi dan rapor

State per kelompok: `berjalan → dikirim_mentor → ditetapkan_pengampu → rapor_terbit`.

1. Karya masuk dashboard mentor, otomatis terkelompok per grup.
2. Mentor memilih **maksimal 10** karya dan **wajib** mengisi catatan rapor untuk **setiap petani** di kelompoknya sebelum bisa menekan "Kirim ke pengampu". Setelah dikirim, pilihan terkunci.
3. Pengampu melihat semua karya pilihan mentor dan memilih **maksimal 5**, lalu "Tetapkan". Konstanta 10 dan 5 ditaruh di konfigurasi.
4. Setelah ditetapkan, rapor semua petani di kelas itu terbit dan notifikasi terkirim.
5. **Publikasi karya tidak dibangun di tahap ini** (disepakati 3 Desember): tidak ada menu, halaman, atau tombol publikasi. Aturan yang berlaku bila nanti dibangun (halaman "Hasil Panen"):
    - Izin penulis diurus langsung oleh host di luar web, jadi web tidak perlu alur persetujuan.
    - Nama yang tampil wajib nama asli.
    - Host hanya boleh menyunting kaidah bahasa (ejaan, tanda baca, tata bahasa), bukan struktur atau isi.
6. **Isi lengkap karya tidak bisa diunduh** di mana pun: tidak ada tombol unduh, cetak, atau ekspor isi karya. Ekspor CSV di dashboard owner hanya memuat judul dan status, bukan isi karya.
7. Karya di luar kelas (`source = mandiri`) tidak ikut kurasi 10/5; mentor cukup memeriksanya (`review_status = diperiksa`) supaya bisa dicicipi teman. Pembagiannya (disepakati 3 Desember):
    - Karya masuk ke **mentor kelompok terakhir** yang diikuti penulis (`works.assigned_mentor_id`).
    - Bila dalam **7 hari** belum diperiksa, karya pindah ke **antrean bersama** yang terlihat oleh semua mentor aktif. Mentor pertama yang menekan "Ambil" menjadi pemeriksanya.
    - Bila mentor terakhir sudah tidak aktif, karya langsung masuk antrean bersama.
    - Host bisa memindahkan karya ke mentor tertentu kapan saja.
    - Dashboard mentor punya dua tab: "Untukku" dan "Antrean bersama".
8. Saat pengampu menetapkan, `works.award` diisi otomatis: `emas` untuk 5 pilihan pengampu, `perak` untuk pilihan mentor lainnya.
9. Tidak ada batas minimal panjang karya. Bentuk bebas (esai, cerpen, puisi, dan lain-lain).

---

## 7. Integrasi (adapter)

Setiap adapter punya `types.ts` (interface), `mock.ts`, `real.ts`. Pemilihan lewat env, mis. `INTEGRATION_THALIB=mock|real`.

### 7.1 Thālib (identitas) · **menunggu spesifikasi tim Kursi Hikmah**

```ts
interface ThalibAuth {
  // real: OIDC authorization code flow; mock: pilih akun demo
  getProfile(accessToken: string): Promise<ThalibProfile>
}
type ThalibProfile = {
  thalibId: string; name: string; email: string; phone?: string;
  gender?: 'ikhwan' | 'akhwat'; birthDate?: string; city?: string
}
```

Asumsi sementara: Thālib menyediakan OIDC (issuer, client id/secret, scope `openid profile email phone`). Bila ternyata berbeda, hanya `real.ts` yang berubah.

### 7.2 Kursi Hikmah (kelas) · **kontrak usulan, perlu disepakati**

Tabur → Kursi Hikmah:

```ts
interface KursiHikmahClient {
  openEnrollment(input: { thalibId: string; classSlug: string; orderId: string }): Promise<{ khEnrollmentId: string; classUrl: string }>
}
```

Kursi Hikmah → Tabur: `POST /api/integrations/kursi-hikmah/events`, header `X-Signature: HMAC-SHA256(body, KH_WEBHOOK_SECRET)`, body:

```json
{ "id": "evt_123", "type": "video.progress", "occurredAt": "2026-12-20T10:00:00Z",
  "thalibId": "th_abc", "classSlug": "indahkan-lukamu",
  "data": { "videoId": "v1", "percent": 64 } }
```

| `type` | `data` | Efek di Tabur |
| --- | --- | --- |
| `enrollment.opened` | `{ khEnrollmentId }` | enrollment → `terbuka` |
| `video.progress` | `{ videoId, percent }` | status "sedang disimak" |
| `stage.changed` | `{ stage }` | tahap kelas |
| `live.attended` | `{ sessionId }` | kehadiran live |
| `idea.submitted` | `{ ideaId, ayatRef, bidang, text }` | tahap ide tercatat |
| `work.submitted` | `{ workId, title, body, ayatRef, bidang, methods[] }` | karya + pohon baru (status `menunggu`) |

Webhook idempoten berdasarkan `id`. Simpan semua kejadian mentah di `integration_events`.

### 7.3 Pembayaran

```ts
interface PaymentGateway {
  createTransaction(input: { orderId: string; amount: number; customer: {...}; items: {...}[] }): Promise<{ snapToken: string; redirectUrl: string }>
  verifyNotification(body: unknown): Promise<{ orderId: string; status: 'paid'|'pending'|'failed'|'expired' }>
}
```

Dua instance: `payments.kelas` (merchant Media2Mimbar) dan `payments.tarahum` (merchant Tarahum). Mock: halaman `/demo/bayar/[orderId]` dengan tombol "Berhasil" dan "Gagal" yang memanggil endpoint notifikasi yang sama.

### 7.4 Tarahum (Amal Club)

Rancangan lengkap dan kontrak usulan v0: `docs/integrasi-tarahum.md`. Dokumentasi API Tarahum belum ada; bagian yang menunggu ditandai `TODO(tarahum)`.

- Host menginput program wakaf (`/host?tab=amal`): nama, deskripsi, target, milestone, link fundraiser Tarahum, ID fundraiser, status (draf/tampil/selesai), urutan.
- "Beramal Sekarang" mengalihkan ke halaman fundraiser Tarahum. Transaksi terjadi di Tarahum (sumber kebenaran). Tabur tidak menerima pembayaran Amal Club.
- Tarahum mengirim setiap transaksi lewat webhook bertanda tangan (`POST /api/integrations/tarahum/transaksi`). Tabur menyimpannya di `amal_transactions`, unik per ID transaksi Tarahum.
- Terkumpul = jumlah transaksi `berhasil`, dihitung ulang setiap ada perubahan. Status `dikembalikan` mengurangi total. Halaman diperbarui lewat polling 10 detik (`program.amalPollMs`).
- Identitas donatur hanya disimpan bila donatur mengizinkan (nama, ID Thālib). Selain itu tampil "Hamba Allah".

```ts
interface TarahumClient {
  parseWebhook(rawBody: string, headers: Headers): TarahumTransaction   // verifikasi + validasi
  listTransactions(fundraiserId: string, since: Date | null): Promise<TarahumTransaction[] | null> // null = belum didukung
}
```

Mock: halaman fundraiser tiruan `/demo/tarahum/[fundraiserId]` mengirim webhook yang sama, lengkap dengan tanda tangan.

### 7.5 Notifikasi (Web Push)

```ts
interface Notifier { send(userId: string, n: { title: string; body: string; url: string }): Promise<void> }
```

Pemicu minimal: pesan baru di grup/DM, kelas terbuka, rapor terbit, izin mencicipi disetujui, pengingat seminar H-1.

---

## 8. Analitik dan KPI

Satu fungsi `track(name, props, userId?)` yang menulis ke tabel `events`. Nama kejadian memakai format `objek.aksi`.

| Kejadian | Props penting | KPI yang dilayani |
| --- | --- | --- |
| `ticket.created` | seminarId, sumber, pernahKajian, utm | Peserta seminar 500, sumber kanal |
| `ticket.checked_in` / `ticket.expired` | seminarId | Kehadiran |
| `donation.paid` | amount, ticketId | Sedekah ke Tarahum |
| `class.checkout_started` / `class.paid` | classId, amount, utm, punyaTiket, hadirSeminar | Konversi seminar → kelas 10%, kelas dari YouTube 20% |
| `enrollment.opened` | classId, groupId | |
| `video.progress`, `live.attended`, `idea.submitted`, `work.submitted` | dari Kursi Hikmah | Penyelesaian kelas 60% |
| `work.mentor_picked`, `work.pengampu_picked`, `report.published`, `work.published` | | Kurasi |
| `garden.tree_grown`, `garden.expanded`, `garden.owner_visited`, `garden.friend_visited`, `garden.taste_requested`, `garden.taste_approved`, `work.reviewed`, `notification.inactive_sent` | source (kelas/mandiri), jenis | Keterlibatan kebun, keaktifan setelah kelas |
| `survey.submitted` | skor 1–5 | Kepuasan seminar 4/5 |
| `amal.donated` | programId, amount | Amal Club (transaksi berhasil dari Tarahum) |
| `amal.fundraiser_opened` | programId | Klik "Beramal Sekarang" |
| `amal.program_saved` | programId | Host menyimpan program |

Simpan parameter `utm_*` dari kunjungan pertama ke cookie dan sertakan di `ticket.created` serta `class.paid`. Link khusus YouTube memakai `utm_source=youtube`.

**Klasifikasi peserta tidak dibangun di web** (disepakati 3 Desember). Tim internal melakukannya manual saat rekap akhir acara. Web cukup menyediakan **ekspor CSV** di dashboard owner, per seminar dan per kelas: data akun, jawaban isian tiket, kehadiran, progres video, kehadiran live, jumlah ide dan karya (judul saja, tanpa isi), status kurasi, dan jumlah karya mandiri setelah kelas.

Dashboard owner menampilkan: tiket dibuat, hadir, hangus, peserta kelas dan konversi, kelas dari YouTube, penyelesaian kelas, sedekah, dan log kejadian terbaru.

Persetujuan data: data peserta kelas masuk analitik selama tergabung di program Tabur. Kebijakan privasi mengikuti UU Pelindungan Data Pribadi; halaman `/kebijakan-privasi` berisi placeholder untuk teks dari tim legal.

---

## 9. Kebun Tabur (game)

Tujuan: menjaga kebiasaan bertadabbur dan berkarya lewat tulisan, juga setelah kelas selesai. Konsep game sudah disetujui Ustadz Budi. Acuan perilaku: `reference/kebun-tabur-3d.html` (purwarupa yang bisa dicoba; tampilannya tidak diikuti). Semua angka di bawah ada di `src/config/kebun.ts`, bukan di logika.

### 9.1 Aturan inti

1. **Satu karya = satu pohon yang berbuah.** Alurnya: ayat ditadabburi → menjadi karya tulis → pohon yang berbuah dan siap dinikmati manfaatnya. Kebun "kaya" berarti banyak pohon. Kebun beragam berarti menulis lintas bidang ilmu; menulis banyak di satu bidang menghasilkan banyak pohon sejenis.
2. **Benih = ayat. Jenis pohon = bidang ilmu ayat**, dipetakan lewat tabel `seed_types` (mis. pendidikan → kurma).
3. **Cara tanam (metodologi).** Saat mengumpulkan karya, petani memilih ayat, bidang ilmu, dan **satu atau lebih** cara tanam dari tabel `methods` (seed: "Tadabbur tematik"; lainnya menyusul). Saat pohon diklik, kartunya menampilkan judul, ayat, jenis dan bidang, cara tanam, status, dan tombol baca.
4. **Sumber karya.** Karya bisa datang dari kelas (`work.submitted` dari Kursi Hikmah) atau ditulis **di luar kelas** lewat tombol "Tulis karya" di kebun. Keduanya masuk basis data dan langsung menumbuhkan pohon (dengan animasi tumbuh).
5. **Pemeriksaan mentor.** Setiap karya punya `review_status`: `menunggu` → `diperiksa`. Karya kelas diperiksa mentor kelompoknya. Karya di luar kelas masuk **antrean pemeriksaan** di dashboard mentor (bagian 6.4). Petani boleh berkonsultasi dulu lewat chat pribadi ke mentor.
6. **Siapa melihat apa.** Pemilik melihat semua pohonnya; pohon yang `menunggu` diberi lencana jam pasir. Pengunjung **hanya melihat pohon yang sudah diperiksa**, dan hanya judulnya. Isi terbuka setelah pemilik menyetujui "izin mencicipi". Pemilik bisa membuat kebunnya privat.
7. **Warna buah dari kurasi** (`award`): biasa = warna asli jenisnya; **perak** = masuk 10 besar pilihan mentor; **emas** = masuk 5 terbaik pilihan pengampu, dan pohonnya bercahaya. Award ditulis otomatis saat kurasi ditetapkan (bagian 6.4).
8. **Lahan.** Lahan awal 4 × 3 = 12 petak. Tombol **"Perluas lahan" hanya muncul saat semua petak sudah terisi**; lahan tidak meluas otomatis. Satu kali perluasan menambah satu kolom (3 petak).
9. **Lahan penuh saat mau menanam.** Begitu petani menekan "Tulis karya" dan semua petak terisi, langsung muncul dialog **"Lahanmu penuh. Mau memperluas lahan?"** dengan pilihan "Perluas lahan" dan "Nanti". Pilih Perluas → lahan bertambah, lalu formulir karya terbuka tanpa jeda. Karya dari kelas yang masuk saat lahan penuh tetap disimpan; petani menerima notifikasi berisi ajakan yang sama, dan dialog itu muncul saat kebun dibuka. Begitu lahan diperluas, pohonnya langsung tertanam.
10. **Tanaman tidak pernah mati atau layu.**
11. **Pekerja kebun.** Karakter bercaping yang mondar-mandir menyiram saat kebun dibuka. Bila pemilik tidak membuka kebunnya selama 14 hari, pekerja tampil **tertidur di dekat gubuk**, juga di mata pengunjung. Saat pemilik datang, pekerja bangun (animasi) lalu kembali sibuk. Hitungan dari `gardens.last_owner_visit_at`.
12. **Notifikasi 14 hari.** Bila tidak ada karya baru selama 14 hari (`gardens.last_work_at`), kirim satu notifikasi ajakan, misalnya "Sudah 2 pekan kebunmu belum bertambah. Ada ayat yang ingin kamu tanam hari ini?". Maksimal satu kali per periode, nadanya mengajak, bukan menegur.
13. **Panen Terbaik** (`/panen-terbaik`): hanya menampilkan 5 karya emas dari siklus kelas terakhir, dengan judul, nama, dan jenis. Tanpa skor dan tanpa peringkat lain. Orang "berlomba" lewat saling berkunjung.
14. **Di luar game:** sedekah, wakaf, dan amal tidak menghasilkan apa pun di kebun.
15. **Lahan kosong dan menulis di luar kelas.** Akun yang belum pernah ikut kelas melihat lahan kosong dengan ajakan ke kelas. "Tulis karya" di luar kelas hanya terbuka untuk akun yang pernah ikut kelas (peserta aktif dan alumni).

### 9.2 Tampilan dan teknologi

**Kebun 3D low poly, lahan di tengah hutan belantara** (diputuskan produser 4 Desember, keputusan #77, #81, dan #85; menggantikan tampilan sementara 2D). Semua aturan di 9.1 tetap sama; hanya tampilannya yang berubah.

- **Teknologi:** Three.js + @react-three/fiber, dimuat malas tanpa SSR. Semua model prosedural (tanpa file aset), material flat-shaded. Kode di `src/components/kebun/3d/`.
- **Lahan di tengah hutan:** kebun adalah lahan terbuka berbatas dinding batu. Di belakang dan di samping: hutan cemara dan pohon bulat yang rapat, medan bersegi low poly yang menanjak menjadi pegunungan batu, dan tiang batu basal berlumut (sebagian dengan cemara di puncaknya). Di sudut depan: kebun berdiri di atas tebing batu yang turun ke sungai, dengan tiang batu pendek sebagai pulau kecil. Jumlah pohon hutan di `kebun.tampilan.pohonHutan`. Gaya sendiri, tidak meniru gim lain (tanpa bangunan, patung, salju, atau dermaga). Hamparan rumput hijau kekuningan berpetak dua nada dengan rumput liar halus serimbun karpet (puluhan ribu helai tipis, pangkal gelap ujung terang, bergoyang pelan; kepadatan di `kebun.tampilan.rumputPerPetak`) yang hanya tumbuh di lahan yang tidak bisa ditanami (bukan di petak tanam, jalan batu, kolam, kanal, lantai saung), petak tanam tanah gembur beralur, jalan batu, dinding tebing dari balok batu bertumpuk dengan lapisan tanah di atasnya dan rumput menjuntai di tepi. Hiasan: saung beratap jerami tiga lapis berumbai, kolam berbatu dengan air terjun yang jatuh ke sungai, pagar kayu, papan nama kebun, pohon cemara dan pohon hias, semak, batu, bunga, jamur, tumpukan kayu bakar, ember kayu, kupu-kupu. Semua kayu (batang pohon, tiang, pagar, lantai) bertekstur serat kayu.
- **Pohon:** gaya low poly seperti acuan "Nature Tree Pack". Bentuk `round` divariasikan tetap per jenis (gerombol, kubus, telur, cemara bertingkat); `palm` dengan pelepah menjuntai; `vine` di para-para; `ground` merambat dengan buah besar. Buah perak berkilap, emas bercahaya dengan kilau berputar, lencana jam pasir untuk karya menunggu. Pohon baru tumbuh dengan animasi elastis; tajuk bergoyang angin.
- **Pekerja kebun:** karakter low poly bergaya kotak (kepala kubus, janggut, caping, rompi, sabuk, sepatu bot). Gerak tegas dan sedikit memantul: berjalan (langkah kaki-tangan berlawanan, badan memantul), mencangkul (ancang-ancang, hentakan, badan memampat, debu), menyiram dengan gembor (tetes air), diam (bernapas, menoleh), tidur di saung (Z melayang), bangun (duduk, melompat, merentang). Angka gerak di `kebun.pekerja`.
- **Cahaya dan suasana:** cahaya pagi berkontras tinggi: matahari rendah (±24°) keemasan dari kiri dengan bayangan panjang dan tegas, cahaya isi kebiruan dari sisi berlawanan, kabut pagi tipis yang memudarkan gunung jauh, tone mapping ACES. Awan bertekstur halus seperti kapas (bola-bola halus, material sheen) melayang tinggi di atas hutan pada ketinggian berbeda, tidak menutupi kebun.
- **Kamera:** ortografis isometrik dengan sudut **tetap** (tidak bisa diputar). Bisa di-zoom (batas di `kebun.kamera`); geser hanya aktif saat diperbesar dan dibatasi supaya kebun tetap di layar. Kebun dan tebingnya selalu dimuat ke layar.
- **Cadangan:** bila WebGL tidak tersedia, kebun memakai grid isometrik 2D (SVG) dengan peta aset `src/config/kebun-aset.ts`. Bila tampilan gagal (error saat render), tampil daftar pohon 2D.
- **Performa:** ringan di HP kelas menengah (geometri dan material dipakai bersama, instancing untuk petak dan hiasan).
- **Aksesibilitas:** tombol "Daftar pohon" membuka semua pohon sebagai daftar teks (keyboard dan pembaca layar). `prefers-reduced-motion` mematikan animasi (pekerja diam, tanpa goyang, awan, air, dan animasi tumbuh).
- **HUD:** nama kebun dan angka (pohon, jenis, emas, perak) di kiri atas; Panen Terbaik dan Kunjungi teman di kanan atas; legenda warna buah; banner "Lahan sudah penuh" + "Perluas lahan"; tombol utama "Tulis karya".
- **Beranda** tidak memuat 3D (supaya ringan): hanya gambar teaser statis `public/gambar/kebun-teaser.webp` dengan jumlah pohon/emas pengguna dan tombol "Lihat kebunku" ke `/kebun`.
- Acuan: diorama isometrik low poly dari produser (4 Des; gaya, kontras, cahaya, detail), `reference/kebun-target-visual.png`, dan contoh gaya low poly dari produser (karakter kotak, paket pohon). `reference/kebun-tabur-3d.html` tetap acuan perilaku.

### 9.3 Konfigurasi

```ts
// src/config/kebun.ts
export const kebun = {
  lahanAwal: { kolom: 4, baris: 3 },
  perluasan: { tambahKolom: 1 },
  hariSampaiPekerjaTidur: 14,
  hariSampaiNotifikasi: 14,
  kurasi: { maksMentor: 10, maksPengampu: 5 },
  hariSampaiAntreanBersama: 7, // karya mandiri belum diperiksa mentor terakhir
  buah: { perak: '#d9dee5', emas: '#f6c63f' },
  tulisDiLuarKelas: 'alumni', // hanya akun yang pernah ikut kelas
}
```

`seed_types` di-seed dengan daftar **draf** (belum dikoreksi Ustadz Budi, beri penanda `status = 'draf'`): pendidikan–kurma, ekonomi–anggur, politik–bidara, keluarga–delima, sosial–pisang, psikologi–labu, kesehatan–habbatussauda, sejarah–tin, geografi–zaitun, sains–biji sawi, akhlak–utrujjah, komunikasi–pohon yang baik. Setiap baris berisi `shape`, warna daun, dan warna buah.

---

## 10. Chat box

Model ala Discord:

- **Forum diskusi umum** (satu per siklus): semua peserta kelas bisa menulis; host memoderasi; pesan pengumuman bisa disematkan.
- **Grup mentor:** satu per mentor per kelas, maksimal 50 petani; mentor sebagai pemilik.
- **Chat pribadi:** petani ↔ mentornya saja.
- Fitur minimal: kirim teks, balas (reply), sematkan, hapus pesan (pemilik pesan, mentor di grupnya, host), lapor pesan, tanda belum dibaca, realtime, riwayat dengan paginasi.
- Ditampilkan sebagai panel melayang di semua halaman Tabur dan sebagai halaman `/chat`. Sediakan rute embed `/embed/chat` (dengan sesi Thālib) untuk dipasang di Kursi Hikmah.
- **Chat tidak dipisah ikhwan dan akhwat** (disepakati 3 Desember): forum umum, grup mentor, dan chat pribadi semuanya campur. Pembagian grup mentor tidak memakai jenis kelamin. Adab dijaga lewat moderasi host.

---

## 11. PWA

- `manifest.webmanifest`: nama "Tabur", warna tema `#1e5a14`, ikon dari logo (buat versi persegi 192 dan 512 px).
- Service worker: cache aset statis, halaman offline sederhana, terima push.
- Minta izin notifikasi **setelah aksi yang jelas** (mis. setelah kelas terbuka atau saat masuk grup mentor), bukan saat halaman pertama dibuka.
- iPhone: notifikasi hanya bekerja setelah tabur.id ditambahkan ke layar utama (iOS 16.4+). Tampilkan panduan pasang bila terdeteksi Safari iOS yang belum terpasang.
- Fallback bila push tidak tersedia: email.

---

## 12. Model data (ringkas)

Nama kolom boleh disesuaikan. Semua tabel punya `id` (uuid), `created_at`, `updated_at`.

```
users(thalib_id unique, name, email, phone, gender, birth_date, city, username unique, role, garden_private bool)
consents(user_id, type: 'analitik_program'|'no_refund', context_id, given_at)
seminars(slug, title, theme, speaker, starts_at null, venue null, capacity, status: draf|buka|tutup|selesai, ticket_fields jsonb)
tickets(seminar_id, user_id, code unique, status: aktif|hadir|hangus, answers jsonb, agree_hangus, checked_in_at)  unique(seminar_id,user_id)
donations(user_id, ticket_id null, kind: sedekah_tiket|wakaf, amount, akad_text, order_id unique, status, invite_eligible)
classes(slug, title, cycle_no, theme, price null, kh_course_ref, status, starts_at null, mentor_capacity default 50)
orders(class_id, user_id, order_id unique, amount, status: pending|paid|failed|expired, paid_at)
enrollments(class_id, user_id, group_id, status: menunggu_kh|terbuka, kh_enrollment_id, stage)
groups(class_id, mentor_id, name)
integration_events(source, external_id unique, type, payload jsonb, processed_at)
class_activity(enrollment_id, type, data jsonb, occurred_at)
seed_types(bidang unique, name, shape, leaf_color, fruit_color, dalil, status: draf|final)
gardens(user_id unique, cols, rows, is_private, last_owner_visit_at, last_work_at, last_inactive_notice_at)
methods(name, status: draf|final)
works(user_id, enrollment_id null, source: kelas|mandiri, external_id unique null, title, body, ayat_ref, seed_type_id, methods text[], review_status: menunggu|diperiksa, assigned_mentor_id null, in_shared_queue bool, reviewed_by null, reviewed_at null, award: none|perak|emas, plot_index null, submitted_at)
taste_requests(work_id, requester_id, status: menunggu|diizinkan|ditolak)  unique(work_id,requester_id)
curation(work_id unique, mentor_pick bool, pengampu_pick bool)
group_curation(group_id unique, status: berjalan|dikirim_mentor)
class_curation(class_id unique, status: berjalan|ditetapkan, decided_at)
report_notes(enrollment_id unique, mentor_id, note)
publications(work_id unique, published_by, published_at, withdrawn_at null)
channels(kind: forum|group|dm, class_id, group_id null)
channel_members(channel_id, user_id, role, last_read_at)
messages(channel_id, user_id, body, reply_to null, pinned bool, deleted_at null)
push_subscriptions(user_id, endpoint unique, keys jsonb)
amal_programs(slug unique, title, description, target, fundraiser_url, tarahum_fundraiser_id unique, milestones jsonb, status: draf|tampil|selesai, sort_order, collected, donor_count, last_transaction_at)
amal_transactions(tarahum_transaction_id unique, tarahum_fundraiser_id, program_id null, amount, status: menunggu|berhasil|gagal|dikembalikan, transacted_at, donor_name null, user_id null, via: webhook|rekonsiliasi)
products(name, description, price null, status)
preorders(product_id, user_id, qty, status)
events(name, user_id null, props jsonb, occurred_at)
```

---

## 13. Desain

Ikuti tampilan simulasi di `reference/master-web-dan-simulasi.html` (bagian 15). Itu acuan visual sementara, tetapi kodenya **jangan disalin mentah**: bangun ulang sebagai komponen.

Panduan merek (Desember 2026, diadaptasi dari panduan postingan IG ke web; preview: kanvas "Preview branding Tabur untuk web"). Nama token lama dipertahankan di kode agar semua halaman ikut berganti.

| Token | Nilai | Pakai untuk |
| --- | --- | --- |
| `arang` (= `green-700`, `ink`) | `#1b221a` | latar gelap (hero), teks utama, tombol utama di latar terang |
| `hutan` | `#2a3329` | kartu di atas latar gelap |
| `lumut` (= `green-600`) | `#343e33` | hover tombol gelap, bilah progres |
| `sage` (= `cream`) | `#eef1ec` | latar halaman terang |
| `perak` | `#dfe4dc` | bagian selang-seling, kartu kelas |
| `mint` | `#e1e7dc` | latar chip |
| `kertas` / `kertas-line` | `#ece3c8` / `#cec6aa` | kartu ayat, bingkai foto |
| `limau` (= `leaf`) | `#a3c24a` | tombol utama di latar gelap (teks arang) |
| `sorot` | `#f2c230` | label sorot (kelas `.sorot`), mis. "Gratis" |
| `ink-soft` | `#4d574c` | teks sekunder di latar terang |
| `kabut` | `#c9d1c6` | teks sekunder di latar gelap |
| `line` | `#d8ddd5` | garis, batas kartu |
| `kh-navy` (tiruan Kursi Hikmah) | `#0f2a36` | |
| Kuning tugas / peringatan | `#f6c445`, latar `#fff3cd` | |

- Huruf: **Lexend** (judul, 500–700; berat 800–900 jatuh ke 700) dan **Inter** (isi, formulir, tabel). TODO(produser): konfirmasi nama font asli dari desainer.
- Sudut: kartu 12 px, tombol 6 px (persegi membulat), chip tetap pil.
- Hero: latar arang dengan tekstur huruf Arab (`public/gambar/merek/pola-arab.png`) dan kaligrafi kuas (`kaligrafi-putih.png`, `kaligrafi-hitam.png`). Berkas ini masih potongan dari gambar panduan; ganti dengan berkas asli desainer.
- Judul boleh campur tebal-miring untuk kata kunci (gaya "…*stuck.*").
- Logo: `assets/logo-tabur.png` (transparan, 604×170), ditampilkan hitam (`brightness-0`) di latar terang dan putih di latar gelap.
- Mobile-first: semua halaman harus nyaman di lebar 360 px. Navigasi utama di HP: bilah bawah (Beranda, Kelas, Kebun, Chat, Akun).
- Aksesibilitas: kontras minimal AA, semua aksi bisa dengan keyboard, label untuk ikon.
- Bahasa Indonesia, kalimat pendek, tanpa jargon teknis di tampilan.

---

## 14. Data demo (seed) dan mode demo

Env `DEMO_MODE=true` mengaktifkan: login demo, pemilih peran di header, tiruan Kursi Hikmah, tiruan pembayaran, dan tombol "Reset data demo" (hanya owner).

Seed minimal:

- 1 owner, 1 host, 1 pengampu (Ustadz Budi, nama tampilan saja), 3 mentor, 12 petani (nama fiktif) tersebar di 3 grup.
- 1 seminar "Indahkan Lukamu" (status `buka`, tanggal kosong → "Tanggal menyusul").
- 1 kelas Siklus Panen 1 "Indahkan Lukamu" dengan harga contoh `Rp0` yang ditandai "contoh".
- Beberapa petani sudah punya tiket, enrollment, ide, dan karya, supaya dashboard mentor dan owner tidak kosong. Kebun Faiz berisi 12 pohon dari 6 jenis (1 emas, 2 perak, 1 menunggu) sehingga lahannya penuh dan tombol "Perluas lahan" langsung bisa dicoba.
- Amal Club: 2 program wakaf tampil (Asrama Putra, Madrasah Al-Fatih) dengan milestone dan transaksi fiktif (termasuk menunggu, gagal, dan dikembalikan), plus 1 program draf.
- 4 produk pre-order dengan harga kosong.
- `seed_types` draf dari bagian 9.

Semua data contoh diberi label "contoh" di tampilan bila menyangkut harga, tanggal, atau angka dana.

---

## 15. Urutan pengerjaan

Kerjakan berurutan. Setiap tahap selesai bila kriteria terima terpenuhi, tes lulus, dan sudah ter-deploy di staging.

| # | Tahap | Kriteria terima |
| --- | --- | --- |
| M0 | Fondasi | Repo, lint, format, tes, CI, deploy staging; token desain; layout + navigasi desktop/HP; `kamus.ts`; skema DB + migrasi + seed; `track()` |
| M1 | Akun dan peran | Login demo dan kerangka provider Thālib; halaman akun; middleware peran; pemilih peran demo; reset demo |
| M2 | Seminar dan tiket | Alur 4 langkah; profil tidak diminta ulang; e-tiket QR; check-in host; tiket hangus; kuota |
| M3 | Sedekah | Adapter pembayaran + mock + Midtrans sandbox (merchant Tarahum); akad tampil; `invite_eligible`; endpoint notifikasi terverifikasi dan idempoten |
| M4 | Kelas | Katalog, detail, checkout dengan 2 persetujuan; order → enrollment → `openEnrollment()`; halaman peralihan; tiruan ruang kelas Kursi Hikmah; webhook kejadian + HMAC + idempoten; buka akses manual |
| M5 | Chat dan PWA | Forum, grup mentor, DM, realtime, moderasi; panel melayang + `/chat` + `/embed/chat`; manifest, service worker, web push, panduan iOS |
| M6 | Kebun | Kebun sesuai bagian 9 (tampilan sementara, aset bisa ditukar): lahan kosong; karya → pohon (kelas dan di luar kelas, pilih cara tanam); lencana menunggu; buah perak/emas; perluas lahan; pekerja sibuk/tidur/bangun; kartu pohon; kebun teman + izin mencicipi; Panen Terbaik; notifikasi 14 hari; daftar pohon 2D sebagai cadangan; konfigurasi di `kebun.ts` |
| M7 | Kurasi dan rapor | Dashboard mentor (≤10, catatan wajib, kunci setelah kirim), pengampu (≤5), rapor terbit + notifikasi |
| M8 | Owner, Amal Club, toko | Dashboard KPI dari `events`; ekspor CSV; Amal Club dari adapter Tarahum; toko pre-order |
| M9 | Pengerasan | Tes Playwright untuk alur: tiket → kelas → ide → karya → kurasi → rapor; audit hak akses; aksesibilitas; performa di HP |

Setelah setiap tahap, perbarui `docs/keputusan.md` (keputusan teknis) dan `docs/status.md` (apa yang sudah bisa dicoba tim, dengan akun demo yang dipakai).

---

## 16. Yang masih terbuka

Tandai di kode dengan `// TODO(produser): ...` atau `// TODO(kursi-hikmah): ...`, jangan menebak diam-diam.

| Hal | Menunggu | Dampak ke kode |
| --- | --- | --- |
| Spesifikasi teknis Thālib (OIDC atau lainnya) | Tim Kursi Hikmah | `integrations/thalib/real.ts` |
| Kontrak data langsung dan `openEnrollment` | Tim Kursi Hikmah | `integrations/kursi-hikmah/real.ts`, daftar tipe kejadian |
| Daftar cara tanam selain tadabbur tematik | Ustadz Budi | seed `methods` |
| Daftar final jenis benih | Ustadz Budi | seed `seed_types` |
| Harga kelas | Finance | data kelas |
| Nama "Amal Club" (sementara) | Tim Tarahum | `kamus.ts` |
| Isi program & milestone Amal Club | Tim Tabur + Tarahum | input host di `/host?tab=amal` |
| Format webhook, tanda tangan, API tarik transaksi, domain fundraiser, atribusi ekosistem | Tim Tarahum | `integrations/tarahum/*`, `docs/integrasi-tarahum.md` (`TODO(tarahum)`) |
| Apakah sedekah tiket ikut dihitung ke program Amal Club | Produser | `features/amal/service.ts` (`TODO(produser)`) |
| Teks kebijakan privasi | Legal | `/kebijakan-privasi` |
