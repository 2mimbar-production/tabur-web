import { getCurrentUser } from "@/lib/auth/session";
import { k } from "@/content/kamus";
import { listClasses } from "@/features/kelas/service";
import { getUserTicket, seminarUtama } from "@/features/tiket/service";
import { getEnrollment } from "@/features/kelas/service";
import { publicPrograms } from "@/features/amal/service";
import { listProducts } from "@/features/toko/service";
import { getGardenView } from "@/features/kebun/service";
import { ButtonLink, Contoh, Progress, cx } from "@/components/ui";
import Image from "next/image";
import { rupiah, tanggal } from "@/lib/format";

export default async function Beranda() {
  const user = await getCurrentUser();
  const [classes, programs, products, garden] = await Promise.all([
    listClasses(),
    publicPrograms().catch(() => []),
    listProducts(),
    user ? getGardenView(user.id, user) : null,
  ]);
  const terlihat = classes.filter((c) => c.status !== "draf");
  const active =
    terlihat.filter((c) => c.status === "buka" || c.status === "berjalan").sort((a, b) => b.cycleNo - a.cycleNo)[0] ??
    terlihat.sort((a, b) => b.cycleNo - a.cycleNo)[0];
  const seminar = await seminarUtama(active?.id);
  const [tiket, ikut] = await Promise.all([
    user && seminar ? getUserTicket(seminar.id, user.id) : null,
    user && active ? getEnrollment(active.id, user.id) : null,
  ]);
  // Tombol utama mengikuti status pengguna (evaluasi A2): sudah di kelas → masuk kelas; punya tiket → e-tiket.
  const utama = ikut
    ? { href: `/kelas/${active!.slug}`, label: k.beranda.kelasSaya }
    : tiket
      ? { href: `/tiket/${tiket.id}`, label: k.beranda.lihatTiket }
      : seminar?.status === "buka"
        ? { href: `/seminar/${seminar.slug}`, label: k.beranda.daftarTiket }
        : seminar
          ? { href: `/seminar/${seminar.slug}`, label: k.beranda.lihatSeminar }
          : null;
  // Program unggulan Amal Club: urutan pertama yang masih berjalan.
  const amal = programs.find((p) => p.status === "tampil") ?? programs[0] ?? null;

  const tombolBesar = "min-h-13 px-6 text-base";
  const kicker = "font-display text-xs tracking-[0.12em] uppercase sm:text-sm";
  const wadah = "mx-auto w-full max-w-6xl px-5 sm:px-8";

  return (
    <div className="halaman-penuh font-sans">
      {/* Hero: arang + tekstur huruf Arab + kaligrafi kuas (panduan merek, keputusan #119/#120). */}
      <section className="bg-hero relative overflow-hidden text-sage">
        <Image
          src="/gambar/merek/kaligrafi-putih.png"
          alt=""
          aria-hidden
          width={328}
          height={228}
          priority
          className="pointer-events-none kaligrafi-lembut absolute -right-16 bottom-0 w-72 opacity-25 select-none sm:w-[28rem] md:top-10 md:bottom-auto md:w-[44rem] md:max-w-[60%] md:opacity-90"
        />
        <div className={`${wadah} relative flex flex-col gap-6 pt-14 pb-16 sm:pt-24 sm:pb-28`}>
          {active && (
            <span className={`${kicker} text-kabut`}>
              {k.beranda.heroKicker(active.cycleNo)} · {active.title}
            </span>
          )}
          <h1 className="font-display max-w-2xl text-[2.6rem] leading-[1.04] font-medium sm:text-7xl md:text-[5.25rem]">
            {k.beranda.heroJudul} <em className="font-bold">{k.beranda.heroJudulTekan}</em>
          </h1>
          <p className="max-w-lg text-base leading-relaxed text-kabut sm:text-lg">{k.beranda.heroLede}</p>
          <div className="flex flex-wrap gap-3 pt-1">
            {utama && (
              <ButtonLink href={utama.href} variant="light" className={tombolBesar}>
                {utama.label}
              </ButtonLink>
            )}
            <ButtonLink href="/kelas" variant="outline-light" className={tombolBesar}>
              {k.beranda.lihatKelas}
            </ButtonLink>
          </div>
        </div>
      </section>

      {/* Seminar: "save the date" */}
      {seminar && (
        <section className="bg-hutan text-sage">
          <div className={`${wadah} flex flex-wrap items-center gap-10 py-16 sm:gap-14 sm:py-24`}>
            <div className="flex min-w-0 flex-[1_1_280px] justify-center">
              <div className="w-full max-w-[22rem] -rotate-2 bg-kertas p-3.5 pb-10 shadow-[0_24px_48px_rgba(0,0,0,0.35)]">
                {seminar.imageId ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`/api/gambar/${seminar.imageId}`} alt="" className="aspect-[4/5] w-full object-cover" />
                ) : (
                  <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#e4dcc2]">
                    <Image
                      src="/gambar/merek/kaligrafi-hitam.png"
                      alt=""
                      aria-hidden
                      fill
                      sizes="352px"
                      className="object-cover opacity-80"
                    />
                  </div>
                )}
              </div>
            </div>
            <div className="flex min-w-0 flex-[999_1_420px] flex-col gap-5">
              <span className={`${kicker} text-kabut`}>{k.beranda.seminarKicker}</span>
              <h2 className="font-display text-4xl leading-[1.05] font-semibold sm:text-[3.5rem]">{seminar.title}</h2>
              {seminar.theme && (
                <p className="max-w-xl text-base leading-relaxed text-kabut sm:text-lg">{seminar.theme}</p>
              )}
              <dl className="grid grid-cols-1 gap-5 border-y border-sage/15 py-6 sm:grid-cols-3">
                <div className="flex flex-col gap-1">
                  <dt className="text-sm text-[#9fa99c]">{k.seminar.pembicara}</dt>
                  <dd className="font-display">{seminar.speaker ?? k.app.lokasiMenyusul}</dd>
                </div>
                <div className="flex flex-col gap-1">
                  <dt className="text-sm text-[#9fa99c]">{k.beranda.tanggal}</dt>
                  <dd className="font-display">
                    {seminar.startsAt ? tanggal(seminar.startsAt, true) : k.app.tanggalMenyusul}
                  </dd>
                </div>
                <div className="flex flex-col gap-1">
                  <dt className="text-sm text-[#9fa99c]">{k.beranda.tempat}</dt>
                  <dd className="font-display">{seminar.venue ?? k.app.lokasiMenyusul}</dd>
                </div>
              </dl>
              <div className="flex flex-wrap items-center gap-5">
                <span className="font-display text-kabut">
                  {k.beranda.pendaftaran} <span className="sorot">{k.beranda.gratisSorot}</span>
                </span>
                <ButtonLink href={`/seminar/${seminar.slug}`} variant="light" className={tombolBesar}>
                  {utama?.href.startsWith("/seminar") ? utama.label : k.beranda.lihatSeminar}
                </ButtonLink>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Tiga langkah */}
      <section className="bg-sage text-arang">
        <div className={`${wadah} flex flex-col gap-10 py-16 sm:py-24`}>
          <div className="flex flex-wrap items-end justify-between gap-6">
            <h2 className="font-display max-w-xl text-4xl leading-[1.05] font-medium sm:text-[3.5rem]">
              {k.beranda.langkahJudul} <em className="font-bold">{k.beranda.langkahJudulTekan}</em>
            </h2>
            <p className="max-w-sm leading-relaxed text-ink-soft">{k.beranda.langkahLede}</p>
          </div>
          <ol className="grid gap-4 sm:grid-cols-3" aria-label={k.app.tagline}>
            {k.beranda.langkah.map((l, i) => {
              const gelap = i === k.beranda.langkah.length - 1;
              return (
                <li
                  key={l.n}
                  className={cx(
                    "flex flex-col gap-3 rounded-[12px] p-7",
                    gelap ? "bg-arang text-sage" : "border border-line bg-white",
                  )}
                >
                  <span
                    className={cx(
                      "font-display text-5xl leading-none font-light",
                      gelap ? "text-limau" : "text-[#8a9487]",
                    )}
                  >
                    {String(l.n).padStart(2, "0")}
                  </span>
                  <h3 className="font-display text-2xl font-semibold">{l.judul}</h3>
                  <p className={cx("leading-relaxed", gelap ? "text-kabut" : "text-ink-soft")}>{l.isi}</p>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      {/* Ayat di kartu kertas */}
      <section className="bg-pola-terang relative overflow-hidden bg-perak text-arang">
        <div className={`${wadah} relative flex flex-wrap items-center gap-12 py-16 sm:py-24`}>
          <div className="flex min-w-0 flex-[999_1_380px] flex-col gap-5">
            <span className={`${kicker} text-ink-soft`}>{k.beranda.ayatKicker}</span>
            <h2 className="font-display max-w-lg text-4xl leading-[1.08] font-medium sm:text-[3.25rem]">
              {k.beranda.ayatJudul} <em className="font-bold">{k.beranda.ayatJudulTekan}</em>
            </h2>
            <p className="max-w-md leading-relaxed text-ink-soft">{k.beranda.ayatLede}</p>
          </div>
          <div className="flex min-w-0 flex-[1_1_320px] justify-center">
            <figure className="flex w-full max-w-[25rem] flex-col items-center gap-5 border border-kertas-line bg-kertas px-8 py-11 text-center shadow-[0_18px_40px_rgba(27,34,26,0.18)]">
              <p lang="ar" dir="rtl" className="font-arab text-4xl leading-[1.7] sm:text-[2.9rem]">
                {k.beranda.ayat.arab}
              </p>
              <blockquote className="font-display text-[1.05rem] leading-relaxed text-[#3a4239] italic">
                {k.beranda.ayat.arti}
              </blockquote>
              <figcaption className="font-display text-sm text-ink-soft">{k.beranda.ayat.sumber}</figcaption>
            </figure>
          </div>
        </div>
      </section>

      {/* Kebun: pernyataan dengan kaligrafi hitam */}
      <section className="relative overflow-hidden bg-sage text-arang">
        <Image
          src="/gambar/merek/kaligrafi-hitam.png"
          alt=""
          aria-hidden
          width={325}
          height={263}
          className="kaligrafi-lembut pointer-events-none absolute -top-4 -left-16 w-80 opacity-25 select-none sm:w-[34rem] md:w-[40rem] md:max-w-[56%] md:opacity-95"
        />
        <div className={`${wadah} relative flex justify-end py-16 sm:py-28`}>
          <div className="flex max-w-md flex-col gap-5">
            <span className={`${kicker} text-ink-soft`}>{k.beranda.kebunJudul}</span>
            <h2 className="font-display text-4xl leading-[1.08] font-medium sm:text-[3.25rem]">
              {k.beranda.kebunJudulPernyataan} <em className="font-bold">{k.beranda.kebunJudulTekan}</em>
            </h2>
            <p className="leading-relaxed text-ink-soft">
              {garden && garden.counts.pohon === 0 ? k.beranda.kebunTeaserKosong : k.beranda.kebunLede}
            </p>
            {garden && garden.counts.pohon > 0 && (
              <p className="font-display text-sm font-semibold">
                {k.kebun.hitung.pohon(garden.counts.pohon)}
                {garden.counts.emas > 0 && <> · {k.kebun.hitung.emas(garden.counts.emas)}</>}
              </p>
            )}
            <p>
              <span className="sorot font-display text-[0.95rem] font-semibold">{k.beranda.kebunSorot}</span>
            </p>
            <div className="pt-1">
              <ButtonLink href="/kebun" className={tombolBesar}>
                {garden ? k.beranda.lihatKebunku : k.beranda.bukaKebun}
              </ButtonLink>
            </div>
          </div>
        </div>
      </section>

      {/* Toko pre-order */}
      {products.length > 0 && (
        <section className="bg-perak text-arang">
          <div className={`${wadah} flex flex-wrap items-center gap-8 py-14 sm:py-20`}>
            <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-3">
              <h2 className="font-display text-3xl font-medium sm:text-4xl">{k.toko.judul}</h2>
              <p className="leading-relaxed text-ink-soft">{k.beranda.tokoLede}</p>
              <div className="pt-1">
                <ButtonLink href="/toko" variant="secondary">
                  {k.beranda.lihatToko}
                </ButtonLink>
              </div>
            </div>
            <ul className="grid min-w-0 flex-[2_1_420px] grid-cols-2 gap-3 sm:grid-cols-4">
              {products.slice(0, 4).map((p) => (
                <li key={p.id} className="flex flex-col gap-1 rounded-[12px] border border-line bg-white p-4">
                  <span
                    aria-hidden
                    className="mb-2 h-2 w-8 rounded-full"
                    style={{ background: p.color ?? "#e1e7dc" }}
                  />
                  <span className="font-display text-sm font-semibold">{p.name}</span>
                  <span className="text-xs text-ink-soft">
                    {p.price === null ? k.app.hargaMenyusul : rupiah(p.price)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* Amal Club */}
      <section className="bg-pola-gelap relative overflow-hidden bg-arang text-sage">
        <div className={`${wadah} relative flex flex-wrap items-center justify-between gap-10 py-16 sm:py-24`}>
          <div className="flex min-w-0 flex-[999_1_420px] flex-col gap-4">
            <span className={`${kicker} text-kabut`}>{k.amal.kicker}</span>
            <h2 className="font-display max-w-xl text-4xl leading-[1.1] font-medium sm:text-5xl">
              {amal?.title ?? k.amal.judul}
            </h2>
            <p className="max-w-lg leading-relaxed text-kabut">{k.beranda.amalLede}</p>
            {amal && (
              <div className="max-w-lg space-y-2 pt-2">
                <Progress value={amal.collected} max={amal.target} label={k.amal.terkumpul} tone="gelap" />
                <p className="text-sm text-kabut">
                  <b className="text-sage">{rupiah(amal.collected)}</b> / {rupiah(amal.target)} <Contoh />
                </p>
              </div>
            )}
          </div>
          <ButtonLink href="/amal-club" variant="light" className={tombolBesar}>
            {k.beranda.ikutWakaf}
          </ButtonLink>
        </div>
      </section>
    </div>
  );
}
