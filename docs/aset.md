# Aset 3D Kebun Tabur

SPEC §9.2: catat sumber dan lisensi setiap aset.

| Aset                                                                | Sumber                                | Lisensi     | Berkas                                      |
| ------------------------------------------------------------------- | ------------------------------------- | ----------- | ------------------------------------------- |
| Pulau lahan, petak rumput & tanah                                   | Prosedural (Three.js, dibuat di kode) | Milik Tabur | `src/components/kebun3d/scene.tsx` (`Land`) |
| Pohon per bentuk (`round`, `palm`, `vine`, `ground`)                | Prosedural, warna dari `seed_types`   | Milik Tabur | `scene.tsx` (`TreeBody`)                    |
| Buah perak (metalik) dan emas (emisi + cahaya titik + halo + kilau) | Prosedural                            | Milik Tabur | `scene.tsx` (`fruitMaterial`, `Tree`)       |
| Lencana jam pasir (menunggu diperiksa)                              | Tekstur kanvas                        | Milik Tabur | `scene.tsx` (`useHourglassTexture`)         |
| Gubuk, kolam, batu, semak, papan nama, awan                         | Prosedural                            | Milik Tabur | `scene.tsx`                                 |
| Pekerja kebun bercaping (jalan, siram, tidur, bangun)               | Prosedural                            | Milik Tabur | `scene.tsx` (`Worker`)                      |

Belum ada aset pihak ketiga. Bila nanti memakai paket low poly CC0 (mis. Kenney, Quaternius) dalam format glTF, tambahkan barisnya di sini lengkap dengan URL sumber dan lisensinya, lalu simpan berkasnya di `public/models/`.
