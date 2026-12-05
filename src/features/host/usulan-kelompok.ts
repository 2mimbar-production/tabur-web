/**
 * Usulan pembagian kelompok berdasarkan bidang pekerjaan (keputusan #87). Fungsi murni supaya mudah dites.
 * Urutan pertimbangan untuk tiap petani yang belum berkelompok:
 *   1. kelompok yang bidang fokusnya sama,
 *   2. kelompok yang anggotanya paling banyak berbidang sama,
 *   3. kelompok paling lengang.
 * Kelompok yang penuh atau terkunci (sudah dikirim ke pengampu) dilewati. Host tetap memeriksa dan menyimpan sendiri.
 */
export type KelompokUsulan = { id: string; focus: string | null; bidangAnggota: (string | null)[]; terkunci?: boolean };
export type PetaniUsulan = { id: string; bidang: string | null };

export function usulkanKelompok(
  kelompok: KelompokUsulan[],
  petani: PetaniUsulan[],
  kapasitas: number,
): Map<string, string | null> {
  const state = kelompok
    .filter((g) => !g.terkunci)
    .map((g) => {
      const per = new Map<string, number>();
      for (const b of g.bidangAnggota) if (b) per.set(b, (per.get(b) ?? 0) + 1);
      return { id: g.id, focus: g.focus, muat: g.bidangAnggota.length, per };
    });
  // Bidang terbanyak diproses lebih dulu supaya rumpun besar mendapat tempat bersama.
  const frek = new Map<string, number>();
  for (const p of petani) if (p.bidang) frek.set(p.bidang, (frek.get(p.bidang) ?? 0) + 1);
  const urut = [...petani].sort((a, b) => {
    const fa = a.bidang ? (frek.get(a.bidang) ?? 0) : -1;
    const fb = b.bidang ? (frek.get(b.bidang) ?? 0) : -1;
    return fb - fa || (a.bidang ?? "").localeCompare(b.bidang ?? "");
  });

  const hasil = new Map<string, string | null>();
  for (const p of urut) {
    let pilih: (typeof state)[number] | null = null;
    let skorPilih = -Infinity;
    for (const g of state) {
      if (g.muat >= kapasitas) continue;
      let skor = 0;
      if (p.bidang && g.focus === p.bidang) skor += 1000;
      if (p.bidang && g.muat > 0) skor += ((g.per.get(p.bidang) ?? 0) / g.muat) * 100;
      // Kelompok berfokus bidang lain tidak dipilih kecuali tidak ada pilihan lain.
      if (g.focus && g.focus !== p.bidang) skor -= 500;
      skor -= g.muat / kapasitas; // pemecah seri: yang lebih lengang
      if (skor > skorPilih) {
        skorPilih = skor;
        pilih = g;
      }
    }
    hasil.set(p.id, pilih?.id ?? null);
    if (pilih) {
      pilih.muat++;
      if (p.bidang) pilih.per.set(p.bidang, (pilih.per.get(p.bidang) ?? 0) + 1);
    }
  }
  return hasil;
}
