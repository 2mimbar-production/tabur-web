# Integrasi Tarahum · Tabur Amal Club

Status: **rancangan**. Dokumentasi API Tarahum belum tersedia, jadi tidak ada endpoint atau struktur data Tarahum yang ditebak.
Yang ada di kode adalah **kontrak usulan v0** dari sisi Tabur. Kontrak ini perlu disepakati atau diganti dengan format resmi Tarahum.
Semua bagian yang menunggu jawaban ditandai `TODO(tarahum)` di kode.

## 1. Alur

```
Host Tabur ──(input program + link & ID fundraiser)──▶ amal_programs
Pengunjung ──"Beramal Sekarang"──▶ /amal-club/<slug>/beramal ──303──▶ halaman fundraiser Tarahum
                                                                     │  (transaksi terjadi di Tarahum)
Tarahum ──POST webhook bertanda tangan──▶ /api/integrations/tarahum/transaksi
        └─▶ verifikasi HMAC + cap waktu ─▶ validasi isi ─▶ amal_transactions (unik per ID transaksi)
        └─▶ hitung ulang amal_programs.collected = SUM(transaksi berhasil)
Halaman /amal-club ──polling 10 detik──▶ /api/amal ──▶ angka, persen, milestone diperbarui
Cron harian ──▶ rekonsiliasi (dilewati sampai Tarahum punya API tarik transaksi)
```

Prinsip yang dijaga:

- **Tarahum adalah sumber kebenaran.** Tabur hanya mencerminkan transaksi. Tabur tidak menambah angka sendiri dan tidak menerima pembayaran Amal Club.
- **Tanpa hitung ganda.** `amal_transactions.tarahum_transaction_id` unik. Kiriman ulang tidak mengubah apa pun. Total selalu dihitung ulang dari jumlah transaksi `berhasil`, bukan ditambah sedikit demi sedikit, dan program dikunci (`FOR UPDATE`) selama proses.
- **Hanya transaksi berhasil yang dihitung.** Status `menunggu`/`gagal` disimpan tetapi tidak dihitung. Status `dikembalikan` (refund) mengurangi total.
- **Status hanya maju.** Urutannya `menunggu` → `berhasil`/`gagal`, lalu `berhasil` → `dikembalikan`. Kiriman lama yang datang terlambat diabaikan.
- **Data inti tidak boleh berubah.** Bila kiriman dengan ID transaksi yang sama membawa nominal atau fundraiser berbeda, kiriman ditolak `409` dan dicatat.

## 2. Kontrak usulan v0 (perlu disepakati)

Kode: `src/integrations/tarahum/webhook.ts`. Bila format resmi berbeda, **cukup file ini (dan `real.ts`) yang diubah**. Layanan dan halaman tidak ikut berubah.

```
POST https://<domain-tabur>/api/integrations/tarahum/transaksi
Content-Type: application/json
X-Tarahum-Timestamp: 1764756000                 (detik Unix)
X-Tarahum-Signature: <hex HMAC-SHA256("<timestamp>.<raw body>", TARAHUM_WEBHOOK_SECRET)>

{
  "event_id": "evt_123",
  "transaction": {
    "id": "TRX-123",                 // unik di Tarahum
    "fundraiser_id": "FR-ABC",       // ID fundraiser yang diinput host di Tabur
    "amount": 100000,                // rupiah, bilangan bulat > 0
    "currency": "IDR",
    "status": "success",             // success | pending | failed | refunded
    "occurred_at": "2026-12-03T10:00:00+07:00",
    "donor": {                        // opsional
      "consent": true,               // donatur mengizinkan identitasnya dibagikan ke Tabur
      "name": "Fulan",
      "thalib_id": "…"               // opsional, untuk menautkan ke akun Thālib
    }
  }
}
```

Jawaban Tabur:

| Kode | Arti                                                                                                                                               |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| 200  | Diterima, termasuk kiriman ulang (`duplicate: true`) dan fundraiser yang belum terdaftar (`terdaftar: false`). Tarahum tidak perlu mengirim ulang. |
| 400  | Body bukan JSON.                                                                                                                                   |
| 401  | Tanda tangan salah, tidak ada, atau cap waktu berselisih > 300 detik.                                                                              |
| 409  | ID transaksi sudah ada dengan nominal/fundraiser berbeda.                                                                                          |
| 422  | Isi tidak sesuai kontrak.                                                                                                                          |
| 500  | Gangguan di Tabur. Tarahum diharapkan mengirim ulang.                                                                                              |

## 3. Keamanan dan data pribadi

- Rahasia `TARAHUM_WEBHOOK_SECRET` hanya ada di variabel lingkungan (Vercel) dan dibagikan ke Tarahum lewat jalur aman. Rahasia ini tidak pernah di-commit.
- Perbandingan tanda tangan memakai `timingSafeEqual`. Cap waktu mencegah pengiriman ulang lama (replay).
- Identitas donatur **hanya disimpan bila `consent: true`**, dan itu pun hanya nama dan ID Thālib. Email, nomor WhatsApp, alamat, dan metode pembayaran tidak diminta dan tidak disimpan. Tanpa izin, donatur tampil sebagai "Hamba Allah".
- Link fundraiser yang diinput host wajib `https`. Bila `TARAHUM_FUNDRAISER_HOSTS` diisi, domainnya juga harus cocok. Tombol "Beramal Sekarang" selalu lewat server (`/amal-club/<slug>/beramal`) dan hanya mengarah ke link program berstatus Tampil yang tersimpan di DB.
- Halaman publik dan `/api/amal` hanya memuat angka agregat, nama program, dan nama donatur yang memberi izin.

## 4. Yang dibutuhkan dari Tarahum

| #   | Kebutuhan                                                                                                             | Dampak di kode                                                           |
| --- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| 1   | Format webhook resmi (atau persetujuan kontrak v0): nama field, daftar status, format waktu, retry policy             | `integrations/tarahum/webhook.ts`, `real.ts`                             |
| 2   | Cara tanda tangan / autentikasi webhook (HMAC? header apa? ada cap waktu?)                                            | `webhook.ts`                                                             |
| 3   | Rahasia webhook untuk staging dan produksi                                                                            | env `TARAHUM_WEBHOOK_SECRET`                                             |
| 4   | Domain resmi halaman fundraiser                                                                                       | env `TARAHUM_FUNDRAISER_HOSTS`                                           |
| 5   | API tarik transaksi per fundraiser (untuk rekonsiliasi webhook yang terlewat): endpoint, autentikasi, paginasi        | `TarahumClient.listTransactions` di `real.ts`, env `TARAHUM_API_URL/KEY` |
| 6   | Bagaimana persetujuan donatur (consent) dikumpulkan di Tarahum dan dikirim                                            | field `donor.consent`                                                    |
| 7   | Apakah `thalib_id` donatur tersedia di Tarahum                                                                        | penautan ke akun                                                         |
| 8   | **Atribusi ekosistem**: parameter di link fundraiser (mis. `?ref=tabur`) agar Tarahum bisa mencatat donasi dari Tabur | `amal-club/[slug]/beramal/route.ts`                                      |
| 9   | Status refund/chargeback: dikirim sebagai event terpisah atau status transaksi?                                       | pemetaan status                                                          |
| 10  | Nama final "Amal Club"                                                                                                | `kamus.ts`                                                               |

## 5. Dashboard Tarahum per ekosistem

Dashboard ini ada di sisi Tarahum, bukan di Tabur. Yang disiapkan Tabur:

- Setiap klik "Beramal Sekarang" tercatat sebagai `amal.fundraiser_opened` (ID program, akun bila masuk) di `events`. Tarahum bisa memakainya untuk mencocokkan angka.
- Begitu Tarahum menyepakati parameter atribusi (butir 8), parameter itu ditambahkan ke URL tujuan di satu tempat (`beramal/route.ts`).
- Total dari Tabur, ekosistem lain, dan keseluruhan dihitung Tarahum dari datanya sendiri. Di Tabur, owner melihat cerminannya di KPI "Donasi Amal Club" (jumlah transaksi berhasil per program yang terdaftar).

## 6. Mode demo

- Program contoh memakai link `/demo/tarahum/<ID fundraiser>`. Link ini hanya diterima bila `DEMO_MODE=true`.
- Halaman tiruan mengirim webhook ke endpoint Tabur yang **sama** dengan Tarahum asli, lengkap dengan tanda tangan v0 memakai `TARAHUM_WEBHOOK_SECRET`.
- `INTEGRATION_TARAHUM=mock|real`. Keduanya memverifikasi webhook dengan cara yang sama, dan keduanya belum punya API tarik transaksi.
