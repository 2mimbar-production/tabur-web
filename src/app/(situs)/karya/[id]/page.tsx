import Link from "@/components/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { istilah, k, statusPohon } from "@/content/kamus";
import { tanggal } from "@/lib/format";
import { canReadWork, getWork } from "@/features/kebun/service";
import { ButtonLink, Card, Chip, Notice } from "@/components/ui";
import { can } from "@/lib/auth/permissions";

export default async function KaryaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const row = await getWork(id);
  if (!row) notFound();
  const viewer = await getCurrentUser();
  const allowed = await canReadWork(viewer, row.w);
  // Pengunjung tidak boleh tahu karya yang belum diperiksa (SPEC §9.1 aturan 6).
  if (!allowed && row.w.reviewStatus === "menunggu") notFound();
  const w = row.w;
  // Berkas asli hanya untuk penulis dan pembaca rapor (keputusan #111); pengunjung kebun tidak melihatnya.
  const bolehUnduh = !!w.fileId && !!viewer && (viewer.id === w.userId || can(viewer.role, "report.readAll"));

  return (
    <article className="mx-auto max-w-2xl">
      <div className="mb-2 flex flex-wrap gap-2">
        {w.award === "emas" && (
          <Chip tone="warn">
            {istilah.buahEmas} · {statusPohon.emas}
          </Chip>
        )}
        {w.award === "perak" && (
          <Chip>
            {istilah.buahPerak} · {statusPohon.perak}
          </Chip>
        )}
        {w.reviewStatus === "menunggu" && <Chip tone="warn">{k.karya.menunggu}</Chip>}
        <Chip>{k.karya.sumber[w.source]}</Chip>
      </div>
      <h1 className="font-display text-4xl font-black">{w.title}</h1>
      <p className="mt-1 text-sm text-ink-soft">
        <Link href={`/kebun/${row.u.username}`} className="underline">
          {k.karya.oleh(row.u.name)}
        </Link>{" "}
        · {tanggal(w.submittedAt)}
      </p>
      <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        <dt className="text-ink-soft">{k.kebun.kartu.benih}</dt>
        <dd>{w.ayatRef || "–"}</dd>
        <dt className="text-ink-soft">{k.kebun.kartu.jenis}</dt>
        <dd>{row.t ? `${row.t.name} · ${k.kebun.kartu.bidang} ${row.t.bidang}` : "–"}</dd>
        <dt className="text-ink-soft">{k.kebun.kartu.caraTanam}</dt>
        <dd>{w.methods.join(", ") || "–"}</dd>
      </dl>
      {bolehUnduh && (
        <ButtonLink href={`/api/berkas-karya/${w.fileId}`} variant="secondary" className="mt-4" prefetch={false}>
          {k.berkas.unduh}
        </ButtonLink>
      )}
      {/* Isi karya tidak bisa diunduh atau dicetak (SPEC §6.4 butir 6). */}
      <Card className="mt-6 print:hidden">
        {allowed ? (
          <div className="leading-relaxed whitespace-pre-wrap">{w.body || "—"}</div>
        ) : (
          <Notice>{k.karya.terkunci}</Notice>
        )}
      </Card>
    </article>
  );
}
