import { notFound } from "next/navigation";
import { requireCapability } from "@/lib/auth/session";
import { k } from "@/content/kamus";
import { listClasses } from "@/features/kelas/service";
import { ambilSeminar } from "@/features/host/acara";
import { ticketCount } from "@/features/tiket/service";
import { ButtonLink, Chip, Notice } from "@/components/ui";
import { KepalaAcara } from "../../kepala";
import { FormSeminar } from "../form";

export const metadata = { title: k.host.acara.seminar };

export default async function UbahSeminar({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ baru?: string }>;
}) {
  const { id } = await params;
  await requireCapability("content.manage", `/host/acara/seminar/${id}`);
  const s = await ambilSeminar(id);
  if (!s) notFound();
  const [kelas, n, sp] = await Promise.all([listClasses(), ticketCount(s.id), searchParams]);
  const a = k.host.acara;
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <KepalaAcara
        judul={s.title}
        chip={
          <Chip tone={s.status === "buka" ? "mint" : s.status === "draf" ? "warn" : "abu"}>
            {a.statusSeminar[s.status]}
          </Chip>
        }
        aksi={
          <>
            <ButtonLink href={`/host/acara/seminar/${s.id}/peserta`} variant="secondary">
              {a.peserta} ({n})
            </ButtonLink>
            <ButtonLink href={`/seminar/${s.slug}`} variant="secondary">
              {a.lihatLaman}
            </ButtonLink>
          </>
        }
      />
      {sp.baru && <Notice tone="mint">{a.dibuat}</Notice>}
      <FormSeminar s={s} kelas={kelas} jumlahTiket={n} />
    </div>
  );
}
