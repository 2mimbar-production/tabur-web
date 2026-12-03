import Link from "next/link";
import { requireUser } from "@/lib/auth/session";
import { k, istilah, statusPohon } from "@/content/kamus";
import { tanggal } from "@/lib/format";
import { reportFor } from "@/features/kurasi/service";
import { ButtonLink, Card, Chip, Notice, Stat } from "@/components/ui";

export const metadata = { title: k.nav.rapor };

export default async function RaporPage({ params }: { params: Promise<{ kelas: string }> }) {
  const { kelas } = await params;
  const user = await requireUser(`/rapor/${kelas}`);
  const r = await reportFor(user.id, kelas);
  if (!r) {
    return (
      <div className="space-y-4">
        <Notice>{k.rapor.tidakTerdaftar}</Notice>
        <ButtonLink href="/kelas">{k.kebun.lihatKelas}</ButtonLink>
      </div>
    );
  }
  const first = user.name.split(" ")[0]!;
  return (
    <div className="space-y-5">
      <div>
        <Chip>
          {istilah.siklus} {r.cls.cycleNo} · {r.cls.title}
        </Chip>
        <h1 className="font-display mt-3 text-4xl font-black">{k.rapor.judul(first)}</h1>
        {r.published && r.decidedAt && (
          <p className="text-sm text-ink-soft">
            {k.rapor.terbitPada}: {tanggal(r.decidedAt)}
          </p>
        )}
      </div>

      <Card className="space-y-2">
        <h2 className="font-bold">{k.rapor.statusLangsung}</h2>
        <div className="flex flex-wrap gap-2 text-sm">
          <Chip>{k.akun.status[r.enrollment.status]}</Chip>
          {r.enrollment.stage && (
            <Chip tone="navy">
              {k.rapor.tahap}: {r.enrollment.stage}
            </Chip>
          )}
          {r.enrollment.lastVideo && <Chip tone="warn">{k.rapor.sedangDisimak(r.enrollment.lastVideo.percent)}</Chip>}
          {r.mentor && (
            <Chip>
              {k.rapor.kelompok}: {r.mentor.groupName} · {r.mentor.name}
            </Chip>
          )}
        </div>
      </Card>

      {!r.published ? (
        <Notice>{k.rapor.belumTerbit}</Notice>
      ) : (
        <Card>
          <h2 className="font-bold">{k.rapor.catatanMentor}</h2>
          <p className="mt-2 whitespace-pre-wrap">{r.note ?? k.rapor.belumAdaCatatan}</p>
        </Card>
      )}

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label={k.rapor.kegiatan}>
        <Stat label={k.rapor.keg.video} value={r.activity.video} />
        <Stat label={k.rapor.keg.live} value={r.activity.live} />
        <Stat label={k.rapor.keg.ide} value={r.activity.ide} />
        <Stat label={k.rapor.keg.karya} value={r.activity.karya} />
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <Card>
          <h2 className="mb-3 font-bold">{k.rapor.statusKurasi}</h2>
          <ul className="space-y-2">
            {r.works.map((w) => (
              <li key={w.id} className="rounded-xl border border-line p-3">
                <Link href={`/karya/${w.id}`} className="font-semibold hover:underline">
                  {w.title}
                </Link>
                <div className="mt-1 flex flex-wrap gap-1">
                  {r.published && w.award === "emas" && (
                    <Chip tone="warn">
                      {istilah.buahEmas} · {statusPohon.emas}
                    </Chip>
                  )}
                  {r.published && w.award === "perak" && (
                    <Chip>
                      {istilah.buahPerak} · {statusPohon.perak}
                    </Chip>
                  )}
                  {w.reviewStatus === "menunggu" && <Chip tone="warn">{k.karya.menunggu}</Chip>}
                  {w.published && <Chip tone="navy">{k.karya.terbit}</Chip>}
                </div>
              </li>
            ))}
            {r.works.length === 0 && <li className="text-sm text-ink-soft">{k.kebun.daftarPohonKosong}</li>}
          </ul>
        </Card>
        <Card>
          <h2 className="mb-3 font-bold">{k.rapor.ringkasanKebun}</h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat label={k.rapor.kebunHitung.pohon} value={r.garden.pohon} />
            <Stat label={k.rapor.kebunHitung.jenis} value={r.garden.jenis} />
            <Stat label={k.rapor.kebunHitung.emas} value={r.garden.emas} />
            <Stat label={k.rapor.kebunHitung.perak} value={r.garden.perak} />
          </div>
          <ButtonLink href="/kebun" variant="secondary" className="mt-4">
            {k.beranda.bukaKebun}
          </ButtonLink>
        </Card>
      </section>
    </div>
  );
}
