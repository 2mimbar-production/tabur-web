import Link from "@/components/link";
import { k } from "@/content/kamus";
import type { User } from "@/db/schema";
import { kelasLiveUntuk } from "@/features/kelas/pertanyaan-live";
import { Notice } from "@/components/ui";

/** Ajakan membuka Pertanyaan Live di dashboard mentor/pengampu selama Fase Sesi live (keputusan #109). */
export async function AjakanPertanyaanLive({ user }: { user: User }) {
  const daftar = await kelasLiveUntuk(user);
  return daftar.map((c) => (
    <Notice key={c.slug} tone="mint">
      {k.pertanyaanLive.ajakanStaf(c.title, c.aktif)}{" "}
      <Link href={`/kelas/${c.slug}/pertanyaan`} className="font-semibold underline">
        {k.pertanyaanLive.lihat}
      </Link>
    </Notice>
  ));
}
