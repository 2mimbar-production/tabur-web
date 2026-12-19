import Link from "@/components/link";
import { k, istilah } from "@/content/kamus";
import { rupiah } from "@/lib/format";
import { activeEnrollmentsOf, hargaSiap, listClasses } from "@/features/kelas/service";
import { getCurrentUser } from "@/lib/auth/session";
import { ButtonLink, Contoh, Empty } from "@/components/ui";
import { Bagian, HalamanPenuh, HeroHalaman, kicker } from "@/components/layout/bagian";

export const metadata = { title: k.kelas.judul };

export default async function KelasKatalog() {
  const classes = (await listClasses()).filter((c) => c.status === "buka" || c.status === "berjalan");
  const user = await getCurrentUser();
  const mine = user ? await activeEnrollmentsOf(user.id) : [];
  return (
    <HalamanPenuh>
      <HeroHalaman title={k.kelas.judul} lede={k.kelas.katalogLede} />
      {mine.length > 0 && (
        <Bagian tone="perak" aria-labelledby="kelas-saya" innerClassName="sm:py-14">
          <h2 id="kelas-saya" className="font-display mb-5 text-3xl font-medium">
            {k.nav.kelasSaya}
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2">
            {mine.map(({ enrollment: e, cls }) => (
              <li key={e.id}>
                <div className="flex h-full flex-col gap-4 rounded-[12px] bg-arang p-7 text-sage">
                  <div className="flex flex-col gap-2">
                    <span className={`${kicker} text-limau`}>
                      {istilah.siklus} {cls.cycleNo}
                    </span>
                    <h3 className="font-display text-2xl font-semibold">{cls.title}</h3>
                    <p className="text-sm text-kabut">
                      {k.akun.status[e.status]}
                      {e.stage ? ` · ${e.stage}` : ""}
                    </p>
                  </div>
                  <div className="mt-auto flex flex-wrap gap-2">
                    {e.status === "terbuka" && cls.status !== "selesai" && (
                      <ButtonLink href={`/kelas/${cls.slug}/masuk`} variant="light">
                        {k.kelas.masukKelas}
                      </ButtonLink>
                    )}
                    <ButtonLink href={`/rapor/${cls.slug}`} variant="outline-light">
                      {k.kelas.rapor}
                    </ButtonLink>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </Bagian>
      )}
      <Bagian>
        {classes.length === 0 ? (
          <Empty>{k.kelas.tidakAda}</Empty>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {classes.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/kelas/${c.slug}`}
                  className="flex h-full flex-col gap-3 rounded-[12px] border border-line bg-white p-7 transition-transform hover:-translate-y-0.5"
                >
                  <span className="font-display text-5xl leading-none font-light text-[#8a9487]">
                    {String(c.cycleNo).padStart(2, "0")}
                  </span>
                  <span className={`${kicker} text-ink-soft`}>
                    {istilah.siklus} {c.cycleNo}
                  </span>
                  <h2 className="font-display text-3xl leading-[1.1] font-semibold">{c.title}</h2>
                  {c.description && <p className="line-clamp-3 leading-relaxed text-ink-soft">{c.description}</p>}
                  <p className="font-display mt-auto pt-2 font-semibold">
                    {hargaSiap(c.price) ? rupiah(c.price) : k.kelas.hargaMenyusul}
                    <Contoh show={c.priceIsExample && hargaSiap(c.price)} />
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Bagian>
    </HalamanPenuh>
  );
}
