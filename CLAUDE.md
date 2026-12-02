# CLAUDE.md · Web Tabur

Baca `SPEC.md` sebelum mengerjakan apa pun. Itu sumber kebenaran untuk fitur, alur, peran, model data, dan urutan pengerjaan (bagian 15).

## Konteks singkat

- Tabur adalah program tadabbur Qur’an Media2Mimbar bersama Ustadz Budi Ashari. Web ini (`tabur.id`) adalah "Gedung Tabur"; ruang kelas ada di Kursi Hikmah (sistem mitra), akun induknya bernama Thālib.
- Tahap sekarang: **build demo** yang bisa dicoba semua tim. Integrasi luar memakai adapter dengan implementasi `mock`.

## Aturan kerja

- Kerjakan satu tahap (M0, M1, ...) per sesi kecuali diminta lain. Akhiri tiap tahap dengan tes lulus dan catatan di `docs/status.md`.
- Semua teks tampilan berbahasa Indonesia dan diambil dari `src/content/kamus.ts`. Jangan menulis istilah metafora langsung di komponen.
- Integrasi luar (Thālib, Kursi Hikmah, Midtrans, Tarahum, push) **selalu** lewat `src/integrations/<nama>/types.ts`. Jangan memanggil API luar dari komponen atau fitur.
- Angka aturan (maks 10 pilihan mentor, maks 5 pilihan pengampu, 50 petani per mentor, aturan kebun) ada di konfigurasi, bukan di logika.
- Hak akses selalu dicek di server.
- Webhook dan notifikasi pembayaran wajib diverifikasi tanda tangannya dan idempoten.
- Jangan menebak keputusan yang belum ada. Tulis `// TODO(produser): ...` atau `// TODO(kursi-hikmah): ...` dan lanjutkan dengan perilaku paling sederhana.
- Jangan memakai data pribadi asli di seed atau staging.
- Rahasia hanya di variabel lingkungan; jangan pernah di-commit. Sediakan `.env.example`.
- Mobile-first: periksa setiap halaman di lebar 360 px.
- Desain mengikuti token di SPEC bagian 13 dan acuan `reference/master-web-dan-simulasi.html` (bagian 15). Bangun ulang sebagai komponen, jangan salin HTML/JS simulasi mentah.

## Perintah

- `pnpm dev` · `pnpm build` · `pnpm lint` · `pnpm typecheck` · `pnpm format`
- `pnpm test` (Vitest; DB uji `tabur_test`) · `pnpm test:e2e` (Playwright; isi `CHROMIUM_PATH` bila Chromium sudah terpasang)
- `pnpm db:generate` (setelah mengubah `src/db/schema.ts`) · `pnpm db:migrate` · `pnpm db:seed` · `pnpm db:reset`
- Next.js di repo ini versi 16 — baca `AGENTS.md` dan dokumentasi di `node_modules/next/dist/docs/` sebelum memakai API Next yang belum familiar.

## Catatan keputusan

- Keputusan teknis → `docs/keputusan.md` (tanggal, keputusan, alasan).
- Yang sudah bisa dicoba tim → `docs/status.md` (fitur, rute, akun demo).
