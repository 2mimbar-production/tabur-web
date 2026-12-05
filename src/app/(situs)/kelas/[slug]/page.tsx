import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { Paragraf } from "@/components/paragraf";
import { k, istilah } from "@/content/kamus";
import { rupiah } from "@/lib/format";
import { getClassBySlug, getEnrollment, hargaSiap } from "@/features/kelas/service";
import { ButtonLink, Card, Chip, Contoh, Notice } from "@/components/ui";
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
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1.3fr)_1fr]">
      {pratinjau && <Notice className="lg:col-span-2">{k.host.acara.draf}</Notice>}
      <section className="space-y-6">
        {c.imageId && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`/api/gambar/${c.imageId}`}
            alt=""
            className="aspect-[16/9] w-full rounded-[24px] border border-line object-cover"
          />
        )}
        <div>
          <Chip>
            {istilah.siklus} {c.cycleNo}
          </Chip>
          <h1 className="font-display mt-3 text-4xl font-black sm:text-5xl">{c.title}</h1>
          {c.description && <Paragraf teks={c.description} className="mt-3 text-ink-soft" />}
        </div>
        <Card>
          <h2 className="font-display mb-4 text-xl font-black">{k.kelas.alurJudul}</h2>
          <ol className="space-y-3">
            {k.kelas.alur.map((a, i) => (
              <li key={a.fase} className="flex gap-3">
                <span className="font-display inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-mint font-black text-green-700">
                  {i + 1}
                </span>
                <div>
                  <div className="text-xs font-semibold text-ink-soft">{a.fase}</div>
                  <div className="font-bold">{a.judul}</div>
                  <p className="text-sm text-ink-soft">{a.isi}</p>
                </div>
              </li>
            ))}
          </ol>
        </Card>
      </section>

      <aside>
        <Card className="space-y-4 lg:sticky lg:top-24">
          <h2 className="font-display text-xl font-black">{k.kelas.bayarJudul}</h2>
          <p className="font-display text-3xl font-black">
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
    </div>
  );
}
