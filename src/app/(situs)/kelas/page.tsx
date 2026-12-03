import Link from "next/link";
import { k, istilah } from "@/content/kamus";
import { rupiah } from "@/lib/format";
import { listClasses } from "@/features/kelas/service";
import { Card, Chip, Contoh, Empty, PageTitle } from "@/components/ui";

export const metadata = { title: k.kelas.judul };

export default async function KelasKatalog() {
  const classes = (await listClasses()).filter((c) => c.status === "buka" || c.status === "berjalan");
  return (
    <div>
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
                    {c.price === null ? k.kelas.hargaMenyusul : rupiah(c.price)}
                    <Contoh show={c.priceIsExample} />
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
