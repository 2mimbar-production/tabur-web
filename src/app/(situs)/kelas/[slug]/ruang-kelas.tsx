import Link from "@/components/link";
import { k, istilah } from "@/content/kamus";
import { URUTAN_FASE, indeksFase } from "@/config/fase";
import type { ClassPhase } from "@/db/schema";
import { namaFase } from "@/features/kelas/fase";
import type { ruangKelas } from "@/features/kelas/ruang";
import { ButtonLink, Card, Chip, Notice, cx } from "@/components/ui";
import { IconCheckCircle, IconCircleDot, IconLock } from "@/components/icons";

type Ruang = Awaited<ReturnType<typeof ruangKelas>>;

/** Fase yang tampil di alur peserta: Persiapan hanya tampil selama kelas belum dimulai. */
const fasePeserta = (kini: ClassPhase) => URUTAN_FASE.filter((f) => f !== "persiapan" || kini === "persiapan");

/**
 * Ruang kelas peserta (keputusan #104): isi mengikuti fase kelas yang digerakkan host.
 * Fase yang sudah lewat bisa dibuka lagi; fase berikutnya terkunci.
 */
export function RuangKelas({
  c,
  r,
  pilih,
}: {
  c: { slug: string; title: string; cycleNo: number };
  r: Ruang;
  pilih?: string;
}) {
  const dipilih: ClassPhase =
    pilih && URUTAN_FASE.includes(pilih as ClassPhase) && r.terbuka(pilih as ClassPhase)
      ? (pilih as ClassPhase)
      : r.fase;
  const lampau = dipilih !== r.fase;
  const isi = k.fase.peserta[dipilih];
  const chat = (id: string | null) => (id ? `/chat?c=${id}` : "/chat");
  const kh = `/kelas/${c.slug}/masuk`;
  const a = k.fase.aksi;

  // Fase menulis: mentor kelompok lewat DM, mentor lain lewat Meja mentor (keputusan #112).
  const tulis = [
    { label: a.kh, href: kh, utama: true },
    ...(r.kanal.dm ? [{ label: a.mentor, href: chat(r.kanal.dm) }] : []),
    ...(r.kanal.meja ? [{ label: a.meja, href: chat(r.kanal.meja) }] : []),
  ];
  const aksi: Record<ClassPhase, { label: string; href: string; utama?: boolean }[]> = {
    persiapan: [],
    perkenalan: [
      { label: a.forum, href: chat(r.kanal.forum), utama: true },
      ...(r.kanal.group ? [{ label: a.kelompok, href: chat(r.kanal.group) }] : []),
    ],
    materi: [
      { label: a.kh, href: kh, utama: true },
      ...(r.kanal.dm ? [{ label: a.mentor, href: chat(r.kanal.dm) }] : []),
    ],
    live: [
      { label: a.pertanyaan, href: `/kelas/${c.slug}/pertanyaan`, utama: true },
      { label: a.kh, href: kh },
      { label: a.forum, href: chat(r.kanal.forum) },
    ],
    ide: tulis,
    menulis: tulis,
    kurasi: [{ label: a.forum, href: chat(r.kanal.forum) }],
    panen: [
      { label: a.rapor, href: `/rapor/${c.slug}`, utama: true },
      { label: a.kebun, href: "/kebun" },
    ],
  };
  const s = k.fase.status;
  const statusFase: Partial<Record<ClassPhase, string>> = {
    materi: s.video(r.status.video.watched, r.status.video.total),
    ide: s.ide(r.status.ide),
    menulis: s.karya(r.status.karya),
    kurasi: s.karya(r.status.karya),
  };

  return (
    <div className="space-y-5">
      <div>
        <Chip>
          {istilah.siklus} {c.cycleNo}
        </Chip>
        <h1 className="font-display mt-3 text-4xl font-black sm:text-5xl">{c.title}</h1>
        <p className="mt-1 text-sm text-ink-soft">{k.fase.judulRuang}</p>
      </div>

      <nav aria-label={k.fase.alurFase} className="-mx-4 overflow-x-auto px-4">
        <ol className="flex gap-2">
          {fasePeserta(r.fase).map((f) => {
            const buka = r.terbuka(f);
            const kini = f === r.fase;
            const aktif = f === dipilih;
            const label = (
              <span className="flex items-center gap-1.5">
                {kini ? <IconCircleDot size={14} /> : buka ? <IconCheckCircle size={14} /> : <IconLock size={13} />}
                {namaFase(f)}
              </span>
            );
            const cls = cx(
              "block shrink-0 rounded-full px-3 py-2 text-xs font-semibold whitespace-nowrap",
              aktif
                ? "bg-green-700 text-white"
                : buka
                  ? "border border-green-600/40 bg-mint text-green-700"
                  : "border border-line bg-white text-ink-soft",
            );
            return (
              <li key={f}>
                {buka ? (
                  <Link
                    href={kini ? `/kelas/${c.slug}` : `/kelas/${c.slug}?fase=${f}`}
                    aria-current={aktif ? "step" : undefined}
                    className={cls}
                    scroll={false}
                  >
                    {label}
                  </Link>
                ) : (
                  <span className={cls} title={k.fase.terkunci} aria-disabled>
                    {label}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1.4fr)_1fr]">
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Chip tone={lampau ? "abu" : "mint"}>{lampau ? k.fase.sudahLewat : k.fase.sedangBerjalan}</Chip>
            {!lampau && r.fase !== "persiapan" && r.fase !== "panen" && (
              <span className="text-xs text-ink-soft">{k.fase.hariKe(r.hari, r.target)}</span>
            )}
          </div>
          <div>
            <p className="text-xs font-semibold text-ink-soft">{namaFase(dipilih)}</p>
            <h2 className="font-display text-2xl font-black">{isi.judul}</h2>
            <p className="mt-2 text-ink-soft">{isi.isi}</p>
          </div>
          {lampau && (
            <Notice>
              {k.fase.melihatLampau(k.fase.nama[dipilih])}{" "}
              <Link href={`/kelas/${c.slug}`} className="font-semibold underline">
                {k.fase.kembaliKini}
              </Link>
            </Notice>
          )}
          {statusFase[dipilih] && <p className="text-sm font-semibold">{statusFase[dipilih]}</p>}
          {!lampau && r.menungguHost && <Notice tone="mint">{k.fase.menungguHost}</Notice>}
          {aksi[dipilih].length > 0 && (
            <div className="flex flex-wrap gap-2">
              {aksi[dipilih].map((x) => (
                <ButtonLink key={x.label} href={x.href} variant={x.utama ? "primary" : "secondary"}>
                  {x.label}
                </ButtonLink>
              ))}
            </div>
          )}
        </Card>

        <aside className="space-y-4">
          <Card className="space-y-2">
            <h2 className="font-display text-lg font-black">{k.host.kelompok.bagian.kelompok}</h2>
            {r.kelompok ? (
              <p className="text-sm">{s.kelompok(r.kelompok.name, r.kelompok.mentor)}</p>
            ) : (
              <Notice>{k.kelas.menungguKelompok}</Notice>
            )}
          </Card>
          <Card className="space-y-2">
            <h2 className="font-display text-lg font-black">{k.fase.alurFase}</h2>
            <ol className="space-y-1.5 text-sm">
              {fasePeserta(r.fase).map((f) => (
                <li
                  key={f}
                  className={cx(
                    "flex items-center gap-2",
                    indeksFase(f) > indeksFase(r.fase) ? "text-ink-soft" : "font-semibold",
                  )}
                >
                  <span aria-hidden>{f === r.fase ? "●" : indeksFase(f) < indeksFase(r.fase) ? "✓" : "○"}</span>
                  {namaFase(f)}
                </li>
              ))}
            </ol>
          </Card>
        </aside>
      </div>
    </div>
  );
}
