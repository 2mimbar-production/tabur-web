import Link from "@/components/link";
import { k } from "@/content/kamus";
import { kebun } from "@/config/kebun";
import { panenTerbaik } from "@/features/kebun/service";
import { Card, Chip, Empty, PageTitle } from "@/components/ui";

export const metadata = { title: k.papan.judul };

/** Panen Terbaik: 5 karya emas siklus terakhir, tanpa skor dan tanpa peringkat lain (SPEC §9.1 aturan 13). */
export default async function PanenTerbaik() {
  const data = await panenTerbaik();
  return (
    <div>
      <PageTitle
        kicker={data ? <Chip tone="warn">{k.papan.siklus(data.cls.cycleNo, data.cls.title)}</Chip> : undefined}
        title={k.papan.judul}
        lede={k.papan.lede(data?.golds.length ?? 0)}
      />
      {!data || data.golds.length === 0 ? (
        <Empty>{k.papan.kosong}</Empty>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.golds.map((g) => (
            <li key={g.id}>
              <Card className="flex h-full flex-col border-[#e8c77a] bg-[#fffaf0]">
                <span
                  aria-hidden
                  className="mb-3 size-5 rounded-full"
                  style={{ background: kebun.buah.emas, border: "2px solid #b07d00" }}
                />
                <h2 className="font-display text-xl font-black">{g.title}</h2>
                <p className="text-sm text-ink-soft">{k.karya.oleh(g.author)}</p>
                <p className="mt-1 flex-1 text-sm">
                  {g.jenis ?? "–"} · {k.kebun.kartu.bidang} {g.bidang ?? "–"}
                </p>
                <Link
                  href={`/kebun/${g.username}`}
                  className="mt-3 text-sm font-semibold text-green-700 hover:underline"
                >
                  {k.papan.kunjungi} →
                </Link>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
