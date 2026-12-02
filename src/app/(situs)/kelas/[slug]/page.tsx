import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { k, istilah } from "@/content/kamus";
import { rupiah } from "@/lib/format";
import { getClassBySlug, getEnrollment } from "@/features/kelas/service";
import { ButtonLink, Card, Chip, Contoh, Notice } from "@/components/ui";
import { CheckoutForm } from "./checkout-form";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const c = await getClassBySlug((await params).slug);
  return { title: c?.title ?? k.kelas.judul };
}

export default async function KelasDetail({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const c = await getClassBySlug(slug);
  if (!c || c.status === "draf") notFound();
  const user = await getCurrentUser();
  const enrollment = user ? await getEnrollment(c.id, user.id) : null;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1.3fr)_1fr]">
      <section className="space-y-6">
        <div>
          <Chip>
            {istilah.siklus} {c.cycleNo}
          </Chip>
          <h1 className="font-display mt-3 text-4xl font-black sm:text-5xl">{c.title}</h1>
          {c.description && <p className="mt-3 text-ink-soft">{c.description}</p>}
        </div>
        <Card>
          <h2 className="font-display mb-4 text-xl font-black">{k.kelas.alurJudul}</h2>
          <ol className="space-y-3">
            {k.kelas.alur.map((a, i) => (
              <li key={a.pekan} className="flex gap-3">
                <span className="font-display inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-mint font-black text-green-700">
                  {i + 1}
                </span>
                <div>
                  <div className="text-xs font-semibold text-ink-soft">{a.pekan}</div>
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
            {c.price === null ? k.kelas.hargaMenyusul : rupiah(c.price)}
            <Contoh show={c.priceIsExample} />
          </p>
          {enrollment ? (
            <>
              <Notice tone="mint">
                {enrollment.status === "terbuka" ? k.kelas.sudahTerdaftar : k.kelas.menungguKh}
              </Notice>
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
          ) : (
            <CheckoutForm slug={c.slug} priceMissing={c.price === null} />
          )}
        </Card>
      </aside>
    </div>
  );
}
