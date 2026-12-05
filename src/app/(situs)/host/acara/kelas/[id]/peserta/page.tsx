import { notFound } from "next/navigation";
import { requireCapability } from "@/lib/auth/session";
import { k } from "@/content/kamus";
import { tanggal } from "@/lib/format";
import { ambilKelas, pesertaKelas } from "@/features/host/acara";
import { Tabel } from "@/components/tabel";
import { Button, ButtonLink, Chip, Input } from "@/components/ui";
import { KepalaAcara } from "../../../kepala";

export const metadata = { title: k.host.acara.peserta };

export default async function PesertaKelas({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const { id } = await params;
  await requireCapability("content.manage", `/host/acara/kelas/${id}/peserta`);
  const c = await ambilKelas(id);
  if (!c) notFound();
  const sp = await searchParams;
  const rows = await pesertaKelas(c.id, sp);
  const p = k.host.acara.pesertaKelas;
  return (
    <div className="space-y-5">
      <KepalaAcara
        judul={p.judul(c.title)}
        aksi={
          <>
            <ButtonLink href={`/host/kelompok/${c.id}`} variant="secondary">
              {k.host.kelompok.atur}
            </ButtonLink>
            <ButtonLink href={`/host/acara/kelas/${c.id}`} variant="secondary">
              {k.host.acara.ubah}
            </ButtonLink>
          </>
        }
      />
      <form className="flex flex-wrap items-end gap-2" role="search">
        <Input name="q" defaultValue={sp.q ?? ""} placeholder={p.cari} aria-label={p.cari} className="max-w-xs" />
        <Button variant="secondary">{k.host.acara.pesertaSeminar.cariTombol}</Button>
      </form>
      <p className="text-sm text-ink-soft">{p.jumlah(rows.length)}</p>
      <Tabel label={p.judul(c.title)} kolom={p.kolom} kosong={rows.length === 0 ? p.kosong : undefined}>
        {rows.map((r) => (
          <tr key={r.id}>
            <td className="font-semibold">{r.name}</td>
            <td>{r.city ?? ""}</td>
            <td>
              <Chip tone={r.status === "terbuka" ? "mint" : "warn"}>{p.status[r.status]}</Chip>
            </td>
            <td className="whitespace-nowrap">{r.group ?? <span className="text-danger">{p.belumKelompok}</span>}</td>
            <td className="whitespace-nowrap">{r.mentor ?? ""}</td>
            <td className="tabular-nums">{r.karya}</td>
            <td className="whitespace-nowrap">{tanggal(r.joinedAt)}</td>
          </tr>
        ))}
      </Tabel>
    </div>
  );
}
