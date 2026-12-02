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

Di luar cakupan tahap ini (non-goals): aplikasi Qur’an untuk tadabbur, kelas on demand, game Kebun Tabur versi penuh (cukup versi dasar di bagian 9), integrasi real Thālib dan Kursi Hikmah (menunggu spesifikasi mereka), pembagian hasil.

---

## 2. Konsep inti (wajib dipahami sebelum menulis kode)

**Satu kartu, dua gedung.**

- **Gedung Tabur (`tabur.id`, aplikasi ini):** tiket seminar + sedekah, pembayaran kelas, Kebun Tabur, etalase karya, Tabur Amal Club, toko pre-order, chat box, dashboard mentor/pengampu/host/owner, rapor.
- **Gedung Kursi Hikmah (sistem terpisah milik mitra):** ruang kelas (video, live, pengumpulan ide dan karya) dan pemegang akun **Thālib**.
- **Akun Thālib:** akun induk ekosistem, seperti akun Google. Pengguna bisa masuk dari Tabur, tetapi basis data identitas ada di Kursi Hikmah. Tabur menyimpan salinan profil yang dibutuhkan dan `thalib_id`.
- **Kelas Tabur hanya dijual di tabur.id** dan tidak tampil di katalog Kursi Hikmah. Setelah pembayaran terkonfirmasi, Tabur memberi tahu Kursi Hikmah, lalu Kursi Hikmah membuka kelas.
- **Data kelas dikirim langsung** dari Kursi Hikmah ke Tabur: video yang sedang disimak, tahap kelas, semua status peserta, ide, dan karya.
- **Chat box** dibangun sendiri di Tabur dan ditampilkan juga di Kursi Hikmah (embed). Acuannya Discord.

**Bahasa metafora** (dari Kamus Metafora Tabur):

| Istilah sistem | Istilah tampilan | Status |
| --- | --- | --- |
| Peserta | Petani | Nama sementara |
| Ayat yang dipilih di tahap ide | Benih | Tetap |
| Bidang ilmu ayat | Jenis benih (mis. pendidikan = kurma) | Daftar menyusul |
| Metode tadabbur | Cara tanam | Tetap |
| Menulis karya | Merawat tanaman | Tetap |
| Karya yang dikumpulkan | Buah | Tetap |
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
| Grafik kebun | SVG isometrik (lihat simulasi). Game penuh nanti bisa pindah ke PixiJS/Phaser |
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
| Publikasi ke etalase, konten, check-in seminar, buka akses kelas manual | – | – | – | ✓ | ✓ |
| Dashboard analitik, atur peran, pengaturan sistem | – | – | – | – | ✓ |

Semua pengecekan hak akses dilakukan di server (route handler / server action), bukan hanya menyembunyikan tombol.

---

## 5. Halaman dan rute

### Publik dan petani

| Rute | Isi | Catatan |
| --- | --- | --- |
| `/` | Beranda: hero Siklus Panen aktif, 3 langkah (Menabur, Memupuk, Membesarkan), mini kebun, Amal Club, toko | |
| `/masuk` | Tombol "Masuk dengan Thālib" | Mode demo: daftar akun demo per peran |
| `/seminar/[slug]` | Detail seminar + alur tiket 4 langkah: pilih seminar → lengkapi tiket → sedekah → konfirmasi | Lihat bagian 6.1 |
| `/tiket/[id]` | E-tiket dengan QR, status (aktif/hadir/hangus), info undangan khusus bila bersedekah | |
| `/kelas` | Katalog kelas Tabur | Harga boleh kosong → tampil "Harga menyusul" |
| `/kelas/[slug]` | Detail, alur 8 pekan, checkout | Lihat bagian 6.2 |
| `/kelas/[slug]/masuk` | Halaman peralihan "Kamu memasuki Kursi Hikmah, ruang belajar Tabur", lalu redirect ke URL kelas Kursi Hikmah | Mode demo: redirect ke `/demo/kursi-hikmah/[slug]` |
| `/kebun` | Kebun sendiri: lahan, benih, tanaman, buah | Bagian 9 |
| `/kebun/[username]` | Kebun petani lain: judul buah + minta izin mencicipi | Fase 3, tetap dibangun di demo |
| `/rapor/[kelas]` | Rapor: catatan mentor, status kurasi, ringkasan kebun dan kegiatan | |
| `/etalase` | Karya yang sudah dipublikasikan host | |
| `/amal-club` | Wakaf Madrasah Al-Fatih: progres dari Tarahum, ikut wakaf | |
| `/toko` | Produk pre-order | |
| `/akun` | Profil dari Thālib (baca saja), status di dua gedung, persetujuan data, pengaturan notifikasi | |
| `/chat` | Chat box layar penuh (di halaman lain tampil sebagai panel melayang) | |

### Dashboard

| Rute | Peran |
| --- | --- |
| `/mentor` | Mentor: karya kelompok, pilih ≤ 10, catatan rapor wajib per petani, kirim ke pengampu |
| `/pengampu` | Pengampu: karya pilihan semua mentor, pilih ≤ 5, tetapkan |
| `/host` | Host: publikasi karya ke etalase, kelola seminar/kelas/produk, check-in tiket (scan QR atau ketik kode), buka akses kelas manual, moderasi forum |
| `/owner` | Owner: KPI, klasifikasi peserta, log kejadian, atur peran |

### Tiruan Kursi Hikmah (hanya mode demo)

`/demo/kursi-hikmah/[slug]` meniru ruang kelas: tandai video disimak (dengan progres %), hadir live, kirim ide (pilih ayat + bidang ilmu), kumpulkan karya (judul + isi). Setiap aksi **memanggil webhook Tabur yang sama** dengan yang nanti dipakai Kursi Hikmah sungguhan (bagian 7.2), sehingga jalur datanya ikut teruji. Tampilannya memakai warna Kursi Hikmah ilustratif (`#0f2a36`) dan lencana "Kelas Tabur", serta saran "kelas lain dari Kursi Hikmah".

---

## 6. Alur utama

### 6.1 Tiket seminar dan sedekah

1. Pengguna harus masuk (Thālib). Data akun **tidak diminta ulang**: nama, email, WhatsApp, jenis kelamin, tanggal lahir, kota ditampilkan dari profil sebagai kartu baca saja.
2. Isian khusus tiket (bisa diubah host, simpan sebagai konfigurasi): pekerjaan/status, sumber info, pernah ikut kajian Ustadz Budi (sering/pernah/belum), centang wajib "Saya paham tiket hangus jika tidak hadir di hari H".
3. Sedekah opsional: pilihan nominal + "Nanti saja". Tampilkan akad: *"Sedekah ini untuk menunjang kebutuhan pendidikan di Madrasah Al-Fatih, disalurkan melalui Tarahum."* Pembayaran lewat **Midtrans milik Tarahum** (adapter `payments.tarahum`).
4. Tiket terbit langsung bila tanpa sedekah. Bila dengan sedekah, tiket terbit setelah status sedekah `paid` (atau tiket terbit dulu dan sedekah dicatat terpisah; pilih yang pertama untuk demo, catat di `docs/keputusan.md`).
5. Pemberi sedekah ditandai `invite_eligible = true` untuk undangan khusus pertemuan berikutnya.
6. Hari H: host check-in lewat QR/kode → status `hadir`. Setelah seminar ditutup (aksi host atau terjadwal), semua tiket `aktif` menjadi `hangus`.
7. Satu pengguna satu tiket per seminar. Kuota per seminar; bila penuh, tombol daftar nonaktif.

### 6.2 Pembayaran kelas

1. Checkout di `/kelas/[slug]`: metode lewat Midtrans Snap (akun Media2Mimbar).
2. Dua centang wajib sebelum bayar: "Saya paham kelas tidak dapat di-refund" dan "Selama tergabung di program Tabur, data kelas saya masuk analitik Web Tabur". Simpan sebagai `consents`.
3. Harga kosong (`null`) → tombol bayar nonaktif dengan label "Harga menyusul". Di mode demo boleh memakai harga contoh dari seed.
4. Notifikasi Midtrans masuk ke `/api/payments/midtrans/notify`. Verifikasi `signature_key` (SHA-512 dari `order_id + status_code + gross_amount + server_key`). Idempoten berdasarkan `order_id`.
5. Status `paid` → buat `enrollment` (status `menunggu_kh`) → panggil `kursiHikmah.openEnrollment()` → setelah berhasil, status `terbuka`, masukkan ke grup mentor (pembagian merata, maks 50 per mentor), kirim notifikasi "Kelas sudah terbuka".
6. Bila pemanggilan ke Kursi Hikmah gagal: coba ulang dengan antrean (backoff), dan host bisa menekan "Buka akses manual".
7. Tidak ada alur refund.

### 6.3 Belajar dan data langsung

Kursi Hikmah mengirim kejadian ke webhook Tabur (bagian 7.2). Tabur menyimpan ke `class_activity`, memperbarui `enrollments.stage`, dan memicu efek: ide → benih baru di kantong; karya → buah (bagian 9). Tampilkan status langsung di akun dan rapor.

### 6.4 Kurasi dan rapor

State per kelompok: `berjalan → dikirim_mentor → ditetapkan_pengampu → rapor_terbit`.

1. Karya masuk dashboard mentor, otomatis terkelompok per grup.
2. Mentor memilih **maksimal 10** karya dan **wajib** mengisi catatan rapor untuk **setiap petani** di kelompoknya sebelum bisa menekan "Kirim ke pengampu". Setelah dikirim, pilihan terkunci.
3. Pengampu melihat semua karya pilihan mentor dan memilih **maksimal 5**, lalu "Tetapkan". Konstanta 10 dan 5 ditaruh di konfigurasi.
4. Setelah ditetapkan, rapor semua petani di kelas itu terbit dan notifikasi terkirim.
5. Publikasi ke etalase **hanya oleh host**, per karya, bisa ditarik kembali. Mekanisme publikasi resmi masih dibicarakan: untuk demo cukup tombol publikasi/tarik.
6. Tidak ada batas minimal panjang karya. Bentuk bebas (esai, cerpen, puisi, dan lain-lain).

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
| `idea.submitted` | `{ ideaId, ayatRef, bidang, text }` | benih baru di kantong |
| `work.submitted` | `{ workId, title, body }` | karya + buah |

Webhook idempoten berdasarkan `id`. Simpan semua kejadian mentah di `integration_events`.

### 7.3 Pembayaran

```ts
interface PaymentGateway {
  createTransaction(input: { orderId: string; amount: number; customer: {...}; items: {...}[] }): Promise<{ snapToken: string; redirectUrl: string }>
  verifyNotification(body: unknown): Promise<{ orderId: string; status: 'paid'|'pending'|'failed'|'expired' }>
}
```

Dua instance: `payments.kelas` (merchant Media2Mimbar) dan `payments.tarahum` (merchant Tarahum). Mock: halaman `/demo/bayar/[orderId]` dengan tombol "Berhasil" dan "Gagal" yang memanggil endpoint notifikasi yang sama.

### 7.4 Tarahum (progres Amal Club)

```ts
interface TarahumProgress { getCampaign(campaignId: string): Promise<{ milestones: { name: string; target: number; collected: number }[]; updatedAt: string }> }
```

Diperbarui otomatis (cron tiap jam atau webhook dari Tarahum). Mock: data seed yang bertambah saat ada sedekah/wakaf demo.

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
| `garden.seed_planted`, `garden.taste_requested`, `garden.taste_approved` | | Keterlibatan kebun |
| `survey.submitted` | skor 1–5 | Kepuasan seminar 4/5 |
| `amal.donated` | amount | Amal Club |

Simpan parameter `utm_*` dari kunjungan pertama ke cookie dan sertakan di `ticket.created` serta `class.paid`. Link khusus YouTube memakai `utm_source=youtube`.

**Klasifikasi peserta** (simpatisan, kader, ahli) disimpan sebagai kolom `classification` di `enrollments`, diisi manual oleh mentor/owner untuk sekarang. Kriteria otomatis menyusul.

Dashboard owner menampilkan: tiket dibuat, hadir, hangus, peserta kelas dan konversi, kelas dari YouTube, penyelesaian kelas, sedekah, klasifikasi, dan log kejadian terbaru.

Persetujuan data: data peserta kelas masuk analitik selama tergabung di program Tabur. Kebijakan privasi mengikuti UU Pelindungan Data Pribadi; halaman `/kebijakan-privasi` berisi placeholder untuk teks dari tim legal.

---

## 9. Kebun Tabur (versi dasar)

Aturan game final menyusul dari produser. Semua angka dan aturan ditaruh di `src/config/kebun.ts` supaya bisa diganti tanpa mengubah logika.

Aturan versi dasar:

1. Setiap pengguna punya kebun sejak akun dibuat. Tanpa kelas aktif → tampil **lahan kosong** dengan ajakan ke kelas. Tidak ada tanam benih di seminar.
2. `idea.submitted` → satu **benih** masuk kantong. Benih = ayat yang dipilih; **jenis benih** ditentukan dari `bidang` lewat tabel `seed_types` (mis. `pendidikan → kurma`). Bila bidang belum dipetakan, pakai jenis "Benih" umum.
3. Petani menanam benih di petak kosong (12 petak) → tanaman tahap `tunas`.
4. `work.submitted` → karya menempel ke tanaman yang dipilih petani (default: tanaman terakhir) dan muncul sebagai **buah** berjudul; tanaman naik ke `berbuah`. Merawat = terus menulis; satu tanaman bisa punya banyak buah.
5. Kunjungi kebun teman: hanya judul buah yang tampil. "Minta izin mencicipi" → pemilik menerima notifikasi → setuju/tolak → bila setuju, peminta bisa membaca isi karya. Pemilik bisa mengatur kebunnya privat.
6. Tampilan: SVG isometrik seperti simulasi (pulau rumput, 12 petak, lumbung, sumur, papan nama, pohon hias, awan). Bentuk tanaman per jenis (`round`, `palm`, `ground`, `vine`) dan warna diambil dari `seed_types`.

`seed_types` di-seed dengan daftar **draf** (belum dikoreksi Ustadz Budi, beri penanda `status = 'draf'`): pendidikan–kurma, ekonomi–anggur, politik–bidara, keluarga–delima, sosial–pisang, psikologi–labu, kesehatan–habbatussauda, sejarah–tin, geografi–zaitun, sains–biji sawi, akhlak–utrujjah, komunikasi–pohon yang baik.

---

## 10. Chat box

Model ala Discord:

- **Forum diskusi umum** (satu per siklus): semua peserta kelas bisa menulis; host memoderasi; pesan pengumuman bisa disematkan.
- **Grup mentor:** satu per mentor per kelas, maksimal 50 petani; mentor sebagai pemilik.
- **Chat pribadi:** petani ↔ mentornya saja.
- Fitur minimal: kirim teks, balas (reply), sematkan, hapus pesan (pemilik pesan, mentor di grupnya, host), lapor pesan, tanda belum dibaca, realtime, riwayat dengan paginasi.
- Ditampilkan sebagai panel melayang di semua halaman Tabur dan sebagai halaman `/chat`. Sediakan rute embed `/embed/chat` (dengan sesi Thālib) untuk dipasang di Kursi Hikmah.
- Pemisahan ruang ikhwan dan akhwat **belum diputuskan**: siapkan kolom `audience` (`semua|ikhwan|akhwat`) pada channel, default `semua`.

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
enrollments(class_id, user_id, group_id, status: menunggu_kh|terbuka, kh_enrollment_id, stage, classification null)
groups(class_id, mentor_id, name)
integration_events(source, external_id unique, type, payload jsonb, processed_at)
class_activity(enrollment_id, type, data jsonb, occurred_at)
seed_types(bidang unique, name, shape, leaf_color, fruit_color, dalil, status: draf|final)
seeds(user_id, enrollment_id, idea_ref, ayat_ref, seed_type_id, plot_index null, stage: kantong|tunas|pohon|berbuah)
works(enrollment_id, user_id, seed_id null, external_id unique, title, body, submitted_at)
taste_requests(work_id, requester_id, status: menunggu|diizinkan|ditolak)  unique(work_id,requester_id)
curation(work_id unique, mentor_pick bool, pengampu_pick bool)
group_curation(group_id unique, status: berjalan|dikirim_mentor)
class_curation(class_id unique, status: berjalan|ditetapkan, decided_at)
report_notes(enrollment_id unique, mentor_id, note)
publications(work_id unique, published_by, published_at, withdrawn_at null)
channels(kind: forum|group|dm, class_id, group_id null, audience)
channel_members(channel_id, user_id, role, last_read_at)
messages(channel_id, user_id, body, reply_to null, pinned bool, deleted_at null)
push_subscriptions(user_id, endpoint unique, keys jsonb)
amal_snapshots(campaign_id, data jsonb, fetched_at)
products(name, description, price null, status)
preorders(product_id, user_id, qty, status)
events(name, user_id null, props jsonb, occurred_at)
```

---

## 13. Desain

Ikuti tampilan simulasi di `reference/master-web-dan-simulasi.html` (bagian 15). Itu acuan visual sementara, tetapi kodenya **jangan disalin mentah**: bangun ulang sebagai komponen.

Token:

| Token | Nilai |
| --- | --- |
| `green-700` (utama, tombol) | `#1e5a14` |
| `green-600` | `#2f7a1f` |
| `green-gradient` (hero) | `#1e5a14 → #2b8a5e` |
| `leaf` | `#b9ea9a` |
| `mint` | `#e3eed8` (latar chip), gradien kartu `#d4e5b8 → #b2dfb0` |
| `cream` (latar halaman) | `#f7f9f2` |
| `ink` | `#1b2616` |
| `ink-soft` | `#5c6b55` |
| `line` | `#dfe5d5` |
| `kh-navy` (tiruan Kursi Hikmah) | `#0f2a36` |
| Kuning tugas / peringatan | `#f6c445`, latar `#fff3cd` |

- Huruf: **Archivo** (judul, 800–900, letter-spacing rapat) dan **Inter** (isi).
- Sudut membulat besar (kartu 20–28 px, tombol pil).
- Logo: `assets/logo-tabur.png` (hijau, transparan, 604×170).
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
- Beberapa petani sudah punya tiket, enrollment, ide, karya, dan buah, supaya dashboard mentor dan owner tidak kosong.
- Kampanye Amal Club dengan 3 milestone contoh.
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
| M6 | Kebun | Lahan kosong; benih dari ide; tanam; buah dari karya; kebun teman + izin mencicipi; konfigurasi di `kebun.ts` |
| M7 | Kurasi dan rapor | Dashboard mentor (≤10, catatan wajib, kunci setelah kirim), pengampu (≤5), rapor terbit + notifikasi, publikasi host, etalase |
| M8 | Owner, Amal Club, toko | Dashboard KPI dari `events`; klasifikasi manual; Amal Club dari adapter Tarahum; toko pre-order |
| M9 | Pengerasan | Tes Playwright untuk alur: tiket → kelas → ide → karya → kurasi → rapor; audit hak akses; aksesibilitas; performa di HP |

Setelah setiap tahap, perbarui `docs/keputusan.md` (keputusan teknis) dan `docs/status.md` (apa yang sudah bisa dicoba tim, dengan akun demo yang dipakai).

---

## 16. Yang masih terbuka

Tandai di kode dengan `// TODO(produser): ...` atau `// TODO(kursi-hikmah): ...`, jangan menebak diam-diam.

| Hal | Menunggu | Dampak ke kode |
| --- | --- | --- |
| Spesifikasi teknis Thālib (OIDC atau lainnya) | Tim Kursi Hikmah | `integrations/thalib/real.ts` |
| Kontrak data langsung dan `openEnrollment` | Tim Kursi Hikmah | `integrations/kursi-hikmah/real.ts`, daftar tipe kejadian |
| Aturan game Kebun Tabur | Produser | `config/kebun.ts` |
| Daftar final jenis benih | Ustadz Budi | seed `seed_types` |
| Harga kelas | Finance | data kelas |
| Mekanisme publikasi karya | Bersama | alur host |
| Pemisahan chat ikhwan/akhwat | Bersama | kolom `audience` |
| Nama final peserta (sementara "petani") dan nama menu | Produser | `kamus.ts` |
| Isian khusus formulir tiket | Produser | `seminars.ticket_fields` |
| Kriteria klasifikasi peserta | Produser | `enrollments.classification` |
| Isi milestone Amal Club | Tarahum | data kampanye |
| Teks kebijakan privasi | Legal | `/kebijakan-privasi` |
