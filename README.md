# Web Tabur · build demo v0.1

Gedung Tabur (`tabur.id`): tiket seminar + sedekah, pembayaran kelas, Kebun Tabur, etalase karya, Tabur Amal Club, toko pre-order, chat box, dan dashboard mentor/pengampu/host/owner. Ruang kelas ada di Kursi Hikmah (sistem mitra) dengan akun induk Thālib.

- Spesifikasi: [`SPEC.md`](SPEC.md) · aturan kerja: [`CLAUDE.md`](CLAUDE.md)
- Keputusan teknis: [`docs/keputusan.md`](docs/keputusan.md)
- Yang sudah bisa dicoba + akun demo: [`docs/status.md`](docs/status.md)
- Acuan tampilan: [`reference/master-web-dan-simulasi.html`](reference/master-web-dan-simulasi.html)

## Menjalankan secara lokal

Butuh Node 22, pnpm 10, dan PostgreSQL 16.

```bash
pnpm install
cp .env.example .env.local        # isi SESSION_SECRET (≥ 32 karakter) dan DATABASE_URL
createdb tabur && createdb tabur_test
pnpm db:migrate && pnpm db:seed
pnpm dev                          # http://localhost:3000 → /masuk untuk akun demo
```

| Perintah                                             | Fungsi                                                                     |
| ---------------------------------------------------- | -------------------------------------------------------------------------- |
| `pnpm dev`                                           | Server pengembangan                                                        |
| `pnpm build` / `pnpm start`                          | Build & jalankan produksi                                                  |
| `pnpm lint` · `pnpm typecheck` · `pnpm format`       | Kualitas kode                                                              |
| `pnpm test`                                          | Vitest (unit + integrasi; DB uji `TEST_DATABASE_URL`, bawaan `tabur_test`) |
| `pnpm test:e2e`                                      | Playwright (menjalankan `pnpm start`; jalankan `pnpm build` dulu)          |
| `pnpm db:generate`                                   | Buat migrasi dari `src/db/schema.ts`                                       |
| `pnpm db:migrate` · `pnpm db:seed` · `pnpm db:reset` | Migrasi, seed data demo, keduanya                                          |

## Struktur

```
src/
  app/                 rute (situs) + demo/kursi-hikmah + embed/chat + api
  components/          UI umum, chat, kebun (grid isometrik 2D, tampilan sementara), PWA
  features/            tiket, kelas, kebun, chat, kurasi, amal, toko, owner, demo
  integrations/        thalib, kursi-hikmah, payments (Midtrans), tarahum, push
    <nama>/types.ts    interface · mock.ts · real.ts · index.ts (pilih lewat env)
  content/kamus.ts     semua teks tampilan & istilah metafora
  config/kebun.ts      aturan game Kebun Tabur (SPEC §9.3)
  config/kebun-aset.ts peta aset kebun (public/kebun/<kunci>.png, lihat docs/aset.md)
  config/program.ts    angka aturan (10/5/50, nominal, backoff)
  db/schema.ts         skema Drizzle
  lib/analytics.ts     track()
drizzle/               migrasi SQL
tests/                 unit, integration, e2e
```

## Integrasi (adapter)

Dipilih lewat env `INTEGRATION_*` (`mock` | `real`; pembayaran juga `sandbox`). Demo memakai `mock`:

- **Thālib**: login demo; `real` = OIDC + PKCE (`/api/auth/thalib/login`). _Menunggu spesifikasi._
- **Kursi Hikmah**: `openEnrollment()` + webhook `POST /api/integrations/kursi-hikmah/events` (HMAC-SHA256 di `X-Signature`, idempoten per `id`). Tiruan ruang kelas: `/demo/kursi-hikmah/[slug]`.
- **Midtrans** (dua merchant): notifikasi `POST /api/payments/midtrans/notify` (SHA-512 `signature_key`, idempoten per `order_id`). Tiruan Snap: `/demo/bayar/[orderId]`. URL _finish_ Snap: `/bayar/hasil`.
- **Tarahum**: progres Amal Club (snapshot di `amal_snapshots`, cron harian).
- **Web Push**: VAPID; `mock` menampilkan notifikasi di aplikasi.

## Deploy staging (Vercel + Supabase)

1. Buat database Postgres (Supabase), ambil connection string _pooler_ (port 6543) → `DATABASE_URL`.
2. Impor repo ke Vercel, isi env dari `.env.example` (`DEMO_MODE=true`, `APP_URL` = URL staging, `SESSION_SECRET`, `KH_WEBHOOK_SECRET`, `CRON_SECRET`).
3. Jalankan `pnpm db:migrate && pnpm db:seed` dengan `DATABASE_URL` staging.
4. Bila Deployment Protection aktif, isi `VERCEL_AUTOMATION_BYPASS_SECRET` agar tiruan bisa memanggil endpoint sendiri.
