import Link from "next/link";
import { k } from "@/content/kamus";
import { etalase } from "@/features/kurasi/service";
import { Card, Chip, Empty, PageTitle } from "@/components/ui";

export const metadata = { title: k.etalase.judul };

export default async function EtalasePage() {
  const items = await etalase();
  return (
    <div>
      <PageTitle title={k.etalase.judul} lede={k.etalase.lede} />
      {items.length === 0 ? (
        <Empty>{k.etalase.kosong}</Empty>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((w) => (
            <li key={w.id}>
              <Card className="flex h-full flex-col">
                <div className="mb-2 flex flex-wrap gap-1">
                  <Chip>{w.cls}</Chip>
                  {w.pengampuPick && <Chip tone="warn">{k.karya.dipilihPengampu}</Chip>}
                </div>
                <h2 className="font-display text-xl font-black">{w.title}</h2>
                <p className="text-sm text-ink-soft">{k.karya.oleh(w.author)}</p>
                <p className="mt-3 line-clamp-4 flex-1 text-sm whitespace-pre-wrap">{w.body}</p>
                <Link href={`/karya/${w.id}`} className="mt-4 text-sm font-semibold text-green-700 hover:underline">
                  {k.etalase.baca} →
                </Link>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
