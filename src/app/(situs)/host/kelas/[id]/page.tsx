import { notFound } from "next/navigation";
import { requireCapability } from "@/lib/auth/session";
import { k } from "@/content/kamus";
import { SARAN_TAHAN_DI_BAWAH_PERSEN, URUTAN_FASE, faseTerbuka, indeksFase } from "@/config/fase";
import { ringkasanPertanyaan } from "@/features/kelas/pertanyaan-live";
import { persen } from "@/features/kelas/fase";
import { panelFase, namaFase } from "@/features/kelas/fase";
import { lanjutFaseAction, mundurFaseAction } from "@/features/kelas/fase-actions";
import { Tabel } from "@/components/tabel";
import { ConfirmButton } from "@/components/confirm-button";
import { ButtonLink, Card, Chip, Notice, cx } from "@/components/ui";
import { tanggal } from "@/lib/format";
import { KepalaAcara } from "../../acara/kepala";

export const metadata = { title: k.fase.host.judul };

const f = k.fase.host;

export default async function FaseKelasHost({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ info?: string; galat?: string }>;
}) {
  const { id } = await params;
  await requireCapability("group.manage", `/host/kelas/${id}`);
  const [d, sp] = await Promise.all([panelFase(id), searchParams]);
  if (!d) notFound();
  const c = d.kelas;
  const kini = indeksFase(c.phase);
  const pl = faseTerbuka(c.phase, "live") ? await ringkasanPertanyaan(c.id) : null;
  const siap = !d.cek.some((x) => x.wajib && !x.ok);

  return (
    <div className="space-y-5">
      <KepalaAcara
        judul={`${f.judul} · ${c.title}`}
        kembali={{ href: "/host?tab=kelompok", label: k.host.kelompok.kembali }}
        aksi={
          <>
            <ButtonLink href={`/host/kelompok/${c.id}`} variant="secondary">
              {f.aturKelompok}
            </ButtonLink>
            <ButtonLink href={`/host/acara/kelas/${c.id}/peserta`} variant="secondary">
              {f.peserta}
            </ButtonLink>
          </>
        }
      />
      {sp.info && <Notice tone="mint">{sp.info}</Notice>}
      {sp.galat && <Notice tone="red">{sp.galat}</Notice>}
      <p className="text-sm text-ink-soft">{f.lede}</p>

      <ol className="flex gap-2 overflow-x-auto pb-1" aria-label={k.fase.alurFase}>
        {URUTAN_FASE.map((x, i) => (
          <li
            key={x}
            aria-current={i === kini ? "step" : undefined}
            className={cx(
              "shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold whitespace-nowrap",
              i === kini
                ? "bg-green-700 text-white"
                : i < kini
                  ? "bg-mint text-green-700"
                  : "border border-line bg-white text-ink-soft",
            )}
          >
            {namaFase(x)}
          </li>
        ))}
      </ol>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="space-y-2">
          <p className="text-xs font-semibold text-ink-soft uppercase">{f.kini}</p>
          <h2 className="font-display text-2xl font-black">{namaFase(c.phase)}</h2>
          <p className="text-sm">
            {k.fase.hariKe(d.hari, d.target)} {d.lewat && <Chip tone="warn">{k.fase.lewatTarget}</Chip>}
          </p>
          {d.pekan && c.phase !== "panen" && (
            <p className="text-sm text-ink-soft">{f.pekanKe(d.pekan.pekan, d.pekan.patokan)}</p>
          )}
          <p className="text-sm text-ink-soft">{k.fase.peserta[c.phase].isi}</p>
          {pl && (
            <p className="flex flex-wrap items-center gap-2 text-sm">
              <ButtonLink href={`/kelas/${c.slug}/pertanyaan`} variant={c.phase === "live" ? "primary" : "secondary"}>
                {k.pertanyaanLive.lihat}
              </ButtonLink>
              <span className="text-ink-soft">{k.pertanyaanLive.ringkasan(pl.aktif, pl.dibahas)}</span>
            </p>
          )}
          {d.sebelum && c.phase !== "panen" && (
            <form action={mundurFaseAction} className="pt-2">
              <input type="hidden" name="classId" value={c.id} />
              <ConfirmButton
                message={f.mundurKonfirmasi(namaFase(d.sebelum))}
                variant="ghost"
                className="min-h-9 px-0 text-sm"
              >
                ← {f.mundur(namaFase(d.sebelum))}
              </ConfirmButton>
            </form>
          )}
        </Card>

        <Card className="space-y-3">
          <p className="text-xs font-semibold text-ink-soft uppercase">{f.berikutnya}</p>
          {!d.ke ? (
            <p className="text-sm text-ink-soft">{k.fase.errors.sudahAkhir}</p>
          ) : d.ke === "panen" ? (
            <>
              <h2 className="font-display text-xl font-black">{namaFase(d.ke)}</h2>
              <p className="text-sm text-ink-soft">{f.panenOtomatis}</p>
            </>
          ) : (
            <>
              <h2 className="font-display text-xl font-black">{namaFase(d.ke)}</h2>
              {d.cek.length > 0 && (
                <div>
                  <p className="mb-1 text-sm font-semibold">{f.periksa}</p>
                  <ul className="space-y-1 text-sm">
                    {d.cek.map((x) => (
                      <li key={x.teks} className="flex items-start gap-2">
                        <span
                          aria-hidden
                          className={x.ok ? "text-green-700" : x.wajib ? "text-danger" : "text-warn-ink"}
                        >
                          {x.ok ? "✓" : x.wajib ? "✕" : "!"}
                        </span>
                        <span>
                          {x.teks} <span className="text-xs text-ink-soft">({x.wajib ? f.cek.wajib : f.cek.info})</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <form action={lanjutFaseAction}>
                <input type="hidden" name="classId" value={c.id} />
                {siap ? (
                  <ConfirmButton
                    message={f.lanjutKonfirmasi(namaFase(d.ke))}
                    variant="primary"
                    className="w-full sm:w-auto"
                  >
                    {f.lanjut(namaFase(d.ke))} →
                  </ConfirmButton>
                ) : (
                  <p className="text-sm text-danger">{k.fase.errors.belumSiap}</p>
                )}
              </form>
            </>
          )}
        </Card>
      </div>

      {d.penyelesaian && (
        <section className="space-y-3" aria-labelledby="penyelesaian">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 id="penyelesaian" className="font-display text-xl font-black">
              {f.penyelesaian}
            </h2>
            <span className="text-sm font-semibold">
              {f.tugas[c.phase]} · {f.selesaiDari(d.penyelesaian.selesai, d.penyelesaian.total)} (
              {f.persen(d.penyelesaian.persen)})
            </span>
          </div>
          <p className="text-sm text-ink-soft">{f.penyelesaianLede}</p>
          {d.lewat && d.penyelesaian.persen < SARAN_TAHAN_DI_BAWAH_PERSEN && <Notice>{f.tahanSaran}</Notice>}
          <Tabel label={f.penyelesaian} kolom={f.kolomPenyelesaian}>
            {d.penyelesaian.kelompok.map((g) => (
              <tr key={g.id ?? "tanpa"}>
                <td className="whitespace-nowrap">{g.name}</td>
                <td className="whitespace-nowrap">{g.mentor}</td>
                <td className="whitespace-nowrap">
                  {g.selesai} / {g.total}
                </td>
                <td className="whitespace-nowrap">{f.persen(persen(g.selesai, g.total))}</td>
              </tr>
            ))}
          </Tabel>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="font-display text-xl font-black">{f.riwayat}</h2>
        <Tabel label={f.riwayat} kolom={f.kolomRiwayat} kosong={d.riwayat.length === 0 ? f.kosongRiwayat : undefined}>
          {d.riwayat.map((r) => (
            <tr key={r.id}>
              <td className="whitespace-nowrap">{tanggal(r.at, true)}</td>
              <td className="whitespace-nowrap">{namaFase(r.from)}</td>
              <td className="whitespace-nowrap">
                {namaFase(r.to)} {r.backward && <Chip tone="warn">{f.mundurTanda}</Chip>}
              </td>
              <td>{r.oleh ?? ""}</td>
            </tr>
          ))}
        </Tabel>
      </section>
    </div>
  );
}
