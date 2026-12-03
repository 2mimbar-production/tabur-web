# Aset Kebun Tabur

SPEC §9.2 (3 Desember): tahap ini memakai **tampilan sementara** — grid isometrik 2D (SVG) dengan gambar pengganti yang digambar kode. Visual final menyusul sebagai gambar 2.5D yang tinggal ditukar tanpa mengubah logika.

## Cara menukar aset

1. Simpan gambar sebagai `public/kebun/<kunci>.png`, **titik tumpu di tengah bawah**.
2. Jalankan `pnpm kebun:aset` (otomatis juga saat `pnpm dev` dan `pnpm build`). Skrip ini menulis daftar file ke `src/config/kebun-aset.terpasang.json`.
3. Bila file ada, kebun memakai file itu; bila tidak, memakai gambar pengganti.
4. Titik tempel buah per jenis diatur di `TITIK_BUAH` (`src/config/kebun-aset.ts`).

## Daftar kunci

| Kunci                                               | Isi                                                                                             | Ukuran (px, sistem koordinat kebun) |
| --------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ----------------------------------- |
| `tile-rumput`                                       | Petak rumput                                                                                    | 64 × 32                             |
| `tile-tanah`                                        | Petak tanam                                                                                     | 54 × 27                             |
| `pohon-<jenis>`                                     | Pohon per jenis, mis. `pohon-kurma`, `pohon-delima`, `pohon-biji-sawi`, `pohon-pohon-yang-baik` | 64 × 84                             |
| `buah-<jenis>`                                      | Buah biasa per jenis, mis. `buah-kurma`                                                         | 8 × 8                               |
| `buah-perak`, `buah-emas`                           | Buah hasil kurasi                                                                               | 8 × 8                               |
| `lencana-menunggu`, `lencana-perak`, `lencana-emas` | Lencana di atas pohon                                                                           | 20 × 20                             |
| `pekerja-sibuk`, `pekerja-tidur`                    | Pekerja kebun bercaping                                                                         | 28 × 44 / 44 × 28                   |
| `saung`                                             | Saung                                                                                           | 96 × 96                             |
| `kolam`                                             | Kolam                                                                                           | 64 × 36                             |
| `papan-nama`                                        | Papan nama kebun (teks nama digambar kode)                                                      | 80 × 56                             |

`<jenis>` = nama jenis di `seed_types` dalam huruf kecil dengan tanda hubung (lihat `slugJenis`). TODO(produser): samakan nama kunci dengan dokumen "Prompt Aset Kebun Tabur".

## Sumber dan lisensi

| Aset                   | Sumber                                               | Lisensi     |
| ---------------------- | ---------------------------------------------------- | ----------- |
| Semua gambar pengganti | Digambar kode di `src/components/kebun/kebun-2d.tsx` | Milik Tabur |

Belum ada file aset di `public/kebun/`. Saat aset final masuk, catat sumber dan lisensinya di tabel ini.
