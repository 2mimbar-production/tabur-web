import Link from "@/components/link";
import { k, istilah } from "@/content/kamus";
import { rupiah } from "@/lib/format";
import { activeEnrollmentsOf, hargaSiap, listClasses } from "@/features/kelas/service";
import { getCurrentUser } from "@/lib/auth/session";
import { ButtonLink, Card, Chip, Contoh, Empty, PageTitle } from "@/components/ui";

export const metadata = { title: k.kelas.judul };

export default async function KelasKatalog() {
  const classes = (await listClasses()).filter((c) => c.status === "buka" || c.status === "berjalan");
  const user = await getCurrentUser();
  const mine = user ? await activeEnrollmentsOf(user.id) : [];
  return (
    <div>
      {mine.length > 0 && (
        <section aria-labelledby="kelas-saya" className="mb-8">
          <h2 id="kelas-saya" className="font-display mb-3 text-2xl font-black">
            {k.nav.kelasSaya}
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {mine.map(({ enrollment: e, cls }) => (
              <li key={e.id}>
                <Card className="flex h-full flex-col gap-3">
                  <div>
                    <Chip>
                      {istilah.siklus} {cls.cycleNo}
                    </Chip>
                    <h3 className="font-display mt-2 text-xl font-black">{cls.title}</h3>
                    <p className="text-sm text-ink-soft">
                      {k.akun.status[e.status]}
                      {e.stage ? ` · ${e.stage}` : ""}
                    </p>
                  </div>
                  <div className="mt-auto flex flex-wrap gap-2">
                    {e.status === "terbuka" && cls.status !== "selesai" && (
                      <ButtonLink href={`/kelas/${cls.slug}/masuk`}>{k.kelas.masukKelas}</ButtonLink>
                    )}
                    <ButtonLink href={`/rapor/${cls.slug}`} variant="secondary">
                      {k.kelas.rapor}
                    </ButtonLink>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        </section>
      )}
      <PageTitle title={k.kelas.judul} lede={k.kelas.katalogLede} />
      {classes.length === 0 ? (
        <Empty>{k.kelas.tidakAda}</Empty>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {classes.map((c) => (
            <li key={c.id}>
              <Link href={`/kelas/${c.slug}`} className="block h-full">
                <Card className="bg-mint-card h-full border-0 transition-transform hover:-translate-y-0.5">
                  <Chip className="bg-white/70">
                    {istilah.siklus} {c.cycleNo}
                  </Chip>
                  <h2 className="font-display mt-3 text-3xl font-black">{c.title}</h2>
                  {c.description && <p className="mt-2 line-clamp-3 text-sm text-ink/80">{c.description}</p>}
                  <p className="mt-4 font-bold">
                    {hargaSiap(c.price) ? rupiah(c.price) : k.kelas.hargaMenyusul}
                    <Contoh show={c.priceIsExample && hargaSiap(c.price)} />
                  </p>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
