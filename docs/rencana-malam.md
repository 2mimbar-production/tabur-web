# Rencana kerja malam (7 Desember 2026)

Dikerjakan otomatis per putaran sampai pagi. Laporan untuk produser disiapkan pukul 06.30 WIB.

## Aturan tiap putaran

1. Ambil satu butir teratas yang belum dicentang.
2. Kerjakan sesuai CLAUDE.md (kamus, config, cek akses di server, mobile 360 px).
3. `pnpm typecheck`, `pnpm lint`, `pnpm test`, build, dan e2e terkait harus lulus. Bila tidak lulus dan tidak bisa dibetulkan, kembalikan perubahan dan catat di bagian Hambatan.
4. Catat keputusan di `docs/keputusan.md`, yang bisa dicoba di `docs/status.md`.
5. Commit ke `main`, push, pastikan Vercel READY. Bila build gagal dua kali, berhenti push dan catat.
6. Centang butir di sini beserta hash commit.
7. Hal yang butuh keputusan produser: jangan ditebak. Tulis `TODO(produser)`, pilih perilaku paling sederhana, dan masukkan ke daftar Pertanyaan untuk pagi.
8. Tidak mengubah rahasia, domain, atau data produksi di luar data demo.

## Antrean

- [x] 1. Simulator satu siklus: `tests/simulasi/siklus.spec.ts` + `pnpm test:simulasi` (seminar → tiket → check-in → kelas → semua fase → kurasi → panen → rapor, memakai jam demo). Hasil di `docs/temuan-simulasi.md` dengan prioritas P1/P2/P3. (1313413)
- [x] 2. Perbaiki temuan simulator P1 (satu temuan per putaran bila besar). S1 diperbaiki di putaran 1 (1313413).
- [x] 3. Perbaiki temuan simulator P2: S5 dan S9 diperbaiki, S7 ikut; S2, S3, S4, S8 ternyata salah deteksi simulator. (e3a3f89)
- [x] 4. Paket 5 evaluasi · kerapian: A5 (status Akun), A6 (hint tombol Lanjut isian tiket), A7 (judul peralihan KH), A8 ("Lima karya emas"), A9 (nama kebun), B4 (menu Laman panitia), B5 (/panitia untuk bukan panitia). B4 ternyata sudah beres; sisanya diperbaiki (#117). (30678d2)
- [x] 5. Temuan simulator P3 yang kecil. S6 (panitia diberi tahu saat ditugaskan, #118). (b4bdb34)
- [x] 6. Jalankan simulator lagi dari awal; pastikan tidak ada temuan baru P1/P2. Dua kali berturut-turut, 0 temuan. (0cb9006)

## Hambatan

(belum ada)

## Pertanyaan untuk produser

1. PDF: isi PDF tidak diambil otomatis. Cukup, atau perlu dibaca otomatis?
2. Tetapkan: bolehkah pengampu menetapkan sebelum semua mentor mengirim? Sekarang wajib semua.
3. Meja mentor: petani bertanya hanya di Fase 4a–4b. Perlu dibuka di fase lain?
