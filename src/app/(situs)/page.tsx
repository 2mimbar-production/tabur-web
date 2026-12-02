import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/session";
import { k } from "@/content/kamus";
import { listClasses } from "@/features/kelas/service";
import { getSeminarBySlug } from "@/features/tiket/service";
import { getCampaign } from "@/features/amal/service";
import { listProducts } from "@/features/toko/service";
import { getGarden } from "@/features/kebun/service";
import { ButtonLink, Card, Chip, Contoh, Progress } from "@/components/ui";
import { GardenScene } from "@/components/kebun/garden-scene";
import { rupiah, tanggal } from "@/lib/format";

export default async function Beranda() {
  const user = await getCurrentUser();
  const [classes, seminar, campaign, products] = await Promise.all([
    listClasses(),
    getSeminarBySlug("indahkan-lukamu"),
    getCampaign().catch(() => null),
    listProducts(),
  ]);
  const active = classes.find((c) => c.status !== "draf") ?? classes[0];
  const garden = user ? await getGarden(user.id) : null;
  const totalTarget = campaign?.data.milestones.reduce((a, m) => a + m.target, 0) ?? 0;
  const totalCollected = campaign?.data.milestones.reduce((a, m) => a + m.collected, 0) ?? 0;

  return (
    <div className="space-y-6">
      <section className="bg-hero relative overflow-hidden rounded-[28px] px-6 py-10 text-white sm:px-12 sm:py-14">
        <div className="relative z-10 max-w-xl">
          {active && <Chip tone="dark">{k.beranda.heroKicker(active.cycleNo)}</Chip>}
          <h1 className="font-display mt-3 text-5xl leading-[0.95] font-black sm:text-7xl">
            {active?.title ?? k.app.name}
          </h1>
          <p className="mt-4 text-white/90 sm:text-lg">{k.beranda.heroLede}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <ButtonLink href={`/seminar/${seminar?.slug ?? "indahkan-lukamu"}`} variant="light">
              {k.beranda.daftarTiket}
            </ButtonLink>
            <ButtonLink href="/kelas" variant="outline-light">
              {k.beranda.lihatKelas}
            </ButtonLink>
          </div>
          <p className="mt-4 text-sm text-white/75">
            {seminar?.startsAt ? tanggal(seminar.startsAt, true) : k.app.tanggalMenyusul} ·{" "}
            {seminar?.venue ?? k.app.lokasiMenyusul}
          </p>
        </div>
        <svg
          viewBox="0 0 240 240"
          aria-hidden
          className="absolute top-1/2 right-6 hidden w-72 -translate-y-1/2 md:block"
        >
          <circle cx="120" cy="120" r="110" fill="rgba(255,255,255,.12)" />
          <ellipse cx="78" cy="56" rx="9" ry="12" transform="rotate(-20 78 56)" fill="#e3eed8" />
          <ellipse cx="102" cy="94" rx="9" ry="12" transform="rotate(-20 102 94)" fill="#e3eed8" />
          <ellipse cx="128" cy="138" rx="9" ry="12" transform="rotate(-20 128 138)" fill="#e3eed8" />
          <path d="M20 200 Q120 170 230 200" stroke="#b9ea9a" strokeWidth="6" fill="none" strokeLinecap="round" />
          <path d="M180 190 V140" stroke="#e3eed8" strokeWidth="5" strokeLinecap="round" />
          <path d="M180 150 C160 150 150 130 150 120 C170 120 180 135 180 150 Z" fill="#b9ea9a" />
          <path d="M180 140 C185 115 205 108 215 110 C210 130 195 140 180 140 Z" fill="#e3eed8" />
        </svg>
      </section>

      <section className="grid gap-3 sm:grid-cols-3" aria-label={k.app.tagline}>
        {k.beranda.langkah.map((l) => (
          <Card key={l.n} className="flex gap-4 p-4">
            <span className="font-display inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-mint text-lg font-black text-green-700">
              {l.n}
            </span>
            <div>
              <h2 className="font-display text-lg font-extrabold">{l.judul}</h2>
              <p className="text-sm text-ink-soft">{l.isi}</p>
            </div>
          </Card>
        ))}
      </section>

      <section className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1.2fr)_1fr]">
        <Link href="/kebun" className="group block">
          <GardenScene
            name={user?.name.split(" ")[0] ?? k.app.name}
            plants={(garden?.plants ?? [])
              .filter((p) => p.plotIndex !== null)
              .map((p) => ({
                plotIndex: p.plotIndex!,
                stage: p.stage,
                shape: p.type.shape,
                leafColor: p.type.leafColor,
                fruitColor: p.type.fruitColor,
                fruitCount: p.fruits.length,
                label: p.type.name,
              }))}
          />
          <div className="mt-2 flex items-center justify-between px-1">
            <div>
              <h2 className="font-display text-xl font-black">{k.beranda.kebunJudul}</h2>
              <p className="text-sm text-ink-soft">{k.beranda.kebunLede}</p>
            </div>
            <span className="shrink-0 text-sm font-semibold text-green-700 group-hover:underline">
              {k.beranda.bukaKebun} →
            </span>
          </div>
        </Link>

        <div className="flex flex-col gap-4">
          <Card>
            <Chip>{k.amal.kicker}</Chip>
            <h2 className="font-display mt-3 text-2xl font-black">{campaign?.data.title ?? k.amal.judul}</h2>
            <p className="mt-1 text-sm text-ink-soft">{k.beranda.amalLede}</p>
            {campaign && (
              <div className="mt-4 space-y-2">
                <Progress value={totalCollected} max={totalTarget} label={k.amal.terkumpul} />
                <p className="text-sm">
                  <b>{rupiah(totalCollected)}</b> <span className="text-ink-soft">/ {rupiah(totalTarget)}</span>
                  <Contoh />
                </p>
              </div>
            )}
            <ButtonLink href="/amal-club" className="mt-4" variant="secondary">
              {k.beranda.ikutWakaf}
            </ButtonLink>
          </Card>
          <Card>
            <h2 className="font-display text-2xl font-black">{k.toko.judul}</h2>
            <p className="mt-1 text-sm text-ink-soft">{k.beranda.tokoLede}</p>
            <ul className="mt-3 grid grid-cols-2 gap-2">
              {products.slice(0, 4).map((p) => (
                <li
                  key={p.id}
                  className="rounded-2xl p-3 text-sm font-semibold"
                  style={{ background: p.color ?? "#e3eed8" }}
                >
                  {p.name}
                  <span className="block text-xs font-normal text-ink-soft">
                    {p.price === null ? k.app.hargaMenyusul : rupiah(p.price)}
                  </span>
                </li>
              ))}
            </ul>
            <ButtonLink href="/toko" className="mt-4" variant="secondary">
              {k.beranda.lihatToko}
            </ButtonLink>
          </Card>
        </div>
      </section>
    </div>
  );
}
