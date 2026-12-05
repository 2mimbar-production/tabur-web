import { notFound } from "next/navigation";
import { requireCapability } from "@/lib/auth/session";
import { k } from "@/content/kamus";
import { jam, tanggal } from "@/lib/format";
import { KUNCI_PEKERJAAN } from "@/config/isian-tiket";
import { STATUS_TIKET, ambilSeminar, pesertaSeminar } from "@/features/host/acara";
import { Tabel } from "@/components/tabel";
import { Button, ButtonLink, Chip, Input, Select } from "@/components/ui";
import { KepalaAcara } from "../../../kepala";

export const metadata = { title: k.host.acara.peserta };

const nadaTiket = { aktif: "mint", hadir: "navy", hangus: "abu" } as const;

export default async function PesertaSeminar({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  const { id } = await params;
  await requireCapability("content.manage", `/host/acara/seminar/${id}/peserta`);
  const s = await ambilSeminar(id);
  if (!s) notFound();
  const sp = await searchParams;
  const rows = await pesertaSeminar(s.id, sp);
  const p = k.host.acara.pesertaSeminar;
  const jawab = (a: Record<string, string | boolean>, key: string) => {
    const v = a[key];
    const lain = a[`${key}_lainnya`];
    return [typeof v === "string" ? v : "", typeof lain === "string" ? `(${lain})` : ""].filter(Boolean).join(" ");
  };
  return (
    <div className="space-y-5">
      <KepalaAcara
        judul={p.judul(s.title)}
        aksi={
          <ButtonLink href={`/host/acara/seminar/${s.id}`} variant="secondary">
            {k.host.acara.ubah}
          </ButtonLink>
        }
      />
      <form className="flex flex-wrap items-end gap-2" role="search">
        <Input name="q" defaultValue={sp.q ?? ""} placeholder={p.cari} aria-label={p.cari} className="max-w-xs" />
        <Select name="status" defaultValue={sp.status ?? ""} aria-label={k.host.acara.field.status} className="w-44">
          <option value="">{p.semua}</option>
          {STATUS_TIKET.map((st) => (
            <option key={st} value={st}>
              {k.tiket.status[st]}
            </option>
          ))}
        </Select>
        <Button variant="secondary">{p.cariTombol}</Button>
      </form>
      <p className="text-sm text-ink-soft">{p.jumlah(rows.length)}</p>
      <Tabel label={p.judul(s.title)} kolom={p.kolom} kosong={rows.length === 0 ? p.kosong : undefined}>
        {rows.map((r) => (
          <tr key={r.id}>
            <td className="font-semibold">{r.name}</td>
            <td className="font-mono text-xs whitespace-nowrap">{r.code}</td>
            <td>
              <Chip tone={nadaTiket[r.status]}>{k.tiket.status[r.status]}</Chip>
            </td>
            <td className="max-w-[12rem] whitespace-normal">{jawab(r.answers, "sumber")}</td>
            <td className="max-w-[14rem] whitespace-normal">{jawab(r.answers, KUNCI_PEKERJAAN)}</td>
            <td>{r.undangan ? <Chip tone="warn">{p.ya}</Chip> : ""}</td>
            <td className="max-w-[14rem] whitespace-normal">{jawab(r.answers, "kebutuhan_khusus")}</td>
            <td className="whitespace-nowrap">
              {r.checkedInAt ? `${tanggal(r.checkedInAt)} ${jam(r.checkedInAt)}` : ""}
            </td>
          </tr>
        ))}
      </Tabel>
    </div>
  );
}
