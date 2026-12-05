import { notFound } from "next/navigation";
import { requireCapability } from "@/lib/auth/session";
import { k } from "@/content/kamus";
import { ambilKelas } from "@/features/host/acara";
import { ButtonLink, Chip, Notice } from "@/components/ui";
import { KepalaAcara } from "../../kepala";
import { FormKelas } from "../form";

export const metadata = { title: k.host.acara.kelas };

export default async function UbahKelas({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ baru?: string }>;
}) {
  const { id } = await params;
  await requireCapability("content.manage", `/host/acara/kelas/${id}`);
  const c = await ambilKelas(id);
  if (!c) notFound();
  const sp = await searchParams;
  const a = k.host.acara;
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <KepalaAcara
        judul={c.title}
        chip={
          <Chip tone={c.status === "buka" || c.status === "berjalan" ? "mint" : c.status === "draf" ? "warn" : "abu"}>
            {a.statusKelas[c.status]}
          </Chip>
        }
        aksi={
          <>
            <ButtonLink href={`/host/acara/kelas/${c.id}/peserta`} variant="secondary">
              {a.peserta}
            </ButtonLink>
            <ButtonLink href={`/kelas/${c.slug}`} variant="secondary">
              {a.lihatLaman}
            </ButtonLink>
          </>
        }
      />
      {sp.baru && <Notice tone="mint">{a.dibuat}</Notice>}
      <FormKelas c={c} siklusBerikut={c.cycleNo} />
    </div>
  );
}
