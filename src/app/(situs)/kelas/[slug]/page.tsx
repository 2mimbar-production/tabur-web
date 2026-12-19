import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { Paragraf } from "@/components/paragraf";
import { k, istilah } from "@/content/kamus";
import { rupiah } from "@/lib/format";
import { getClassBySlug, getEnrollment, hargaSiap } from "@/features/kelas/service";
import { ButtonLink, Card, Contoh, Notice, cx } from "@/components/ui";
import { Bagian, BingkaiKertas, HalamanPenuh, HeroHalaman, kicker } from "@/components/layout/bagian";
import { CheckoutForm } from "./checkout-form";
import { RuangKelas } from "./ruang-kelas";
import { ruangKelas } from "@/features/kelas/ruang";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const c = await getClassBySlug((await params).slug);
  return { title: c?.title ?? k.kelas.judul };
}

export default async function KelasDetail({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ fase?: string }>;
}) {
  const { slug } = await params;
  const c = await getClassBySlug(slug);
  if (!c) notFound();
  const user = await getCurrentUser();
  const pratinjau = c.status === "draf";
  if (pratinjau && !(user && can(user.role, "content.manage"))) notFound();
  const enrollment = user ? await getEnrollment(c.id, user.id) : null;

  // Peserta yang kelasnya sudah terbuka melihat ruang kelas sesuai fase (keputusan #104).
  if (user && enrollment?.status === "terbuka") {
    const r = await ruangKelas(c, enrollment, user.id);
    return <RuangKelas c={c} r={r} pilih={(await searchParams).fase} />;
  }

  return (
    <HalamanPenuh>
      <HeroHalaman
        atas={pratinjau && <Notice>{k.host.acara.draf}</Notice>}
        label={
          <>
            {istilah.siklus} {c.cycleNo}
          </>
        }
        title={c.title}
        lede={c.description && <Paragraf teks={c.description} />}
        aside={c.imageId ? <BingkaiKertas imageId={c.imageId} /> : undefined}
      />

      <Bagian innerClassName="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1.3fr)_1fr]">
        <section aria-labelledby="alur-kelas" className="flex flex-col gap-5">
          <h2 id="alur-kelas" className="font-display text-3xl leading-[1.1] font-medium sm:text-4xl">
            {k.kelas.alurJudul}
          </h2>
          <ol className="grid gap-3">
            {k.kelas.alur.map((a, i) => {
              const gelap = i === k.kelas.alur.length - 1;
              return (
                <li
                  key={a.fase}
                  className={cx(
                    "flex gap-5 rounded-[12px] p-5 sm:p-6",
                    gelap ? "bg-arang text-sage" : "border border-line bg-white",
                  )}
                >
                  <span
                    className={cx(
                      "font-display w-12 shrink-0 text-4xl leading-none font-light",
                      gelap ? "text-limau" : "text-[#8a9487]",
                    )}
                  >
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <div className="flex flex-col gap-1">
                    <span className={cx(kicker, gelap ? "text-kabut" : "text-ink-soft")}>{a.fase}</span>
                    <h3 className="font-display text-lg font-semibold">{a.judul}</h3>
                    <p className={cx("text-sm leading-relaxed", gelap ? "text-kabut" : "text-ink-soft")}>{a.isi}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        <aside>
          <Card className="space-y-4 p-6 sm:p-7 lg:sticky lg:top-24">
            <h2 className="font-display text-xl font-semibold">{k.kelas.bayarJudul}</h2>
            <p className="font-display text-3xl font-semibold">
              {hargaSiap(c.price) ? rupiah(c.price) : k.kelas.hargaMenyusul}
              <Contoh show={c.priceIsExample && hargaSiap(c.price)} />
            </p>
            {enrollment ? (
              <>
                <Notice tone="mint">
                  {enrollment.status === "terbuka" ? k.kelas.sudahTerdaftar : k.kelas.menungguKh}
                </Notice>
                {enrollment.status === "terbuka" && !enrollment.groupId && <Notice>{k.kelas.menungguKelompok}</Notice>}
                <ButtonLink href={`/kelas/${c.slug}/masuk`} className="w-full">
                  {k.kelas.masukKelas}
                </ButtonLink>
                <ButtonLink href={`/rapor/${c.slug}`} variant="secondary" className="w-full">
                  {k.kelas.rapor}
                </ButtonLink>
              </>
            ) : !user ? (
              <ButtonLink href={`/masuk?lanjut=/kelas/${c.slug}`} className="w-full">
                {k.kelas.masukDulu}
              </ButtonLink>
            ) : c.status !== "buka" ? (
              <Notice>{k.kelas.pendaftaranTutup}</Notice>
            ) : (
              <CheckoutForm slug={c.slug} priceMissing={!hargaSiap(c.price)} />
            )}
          </Card>
        </aside>
      </Bagian>
    </HalamanPenuh>
  );
}
