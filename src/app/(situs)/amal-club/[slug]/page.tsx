import Link from "@/components/link";
import { notFound } from "next/navigation";
import { k } from "@/content/kamus";
import { rupiah, tanggal } from "@/lib/format";
import { publicProgram, recentDonations, toView } from "@/features/amal/service";
import { Card } from "@/components/ui";
import { Bagian, HalamanPenuh, HeroHalaman } from "@/components/layout/bagian";
import { DetailLangsung } from "@/components/amal/kartu-program";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const p = await publicProgram((await params).slug);
  return { title: p?.title ?? k.amal.kicker };
}

export default async function ProgramAmal({ params }: { params: Promise<{ slug: string }> }) {
  const p = await publicProgram((await params).slug);
  if (!p) notFound();
  const donors = await recentDonations(p.id);
  return (
    <HalamanPenuh>
      <HeroHalaman
        atas={
          <Link href="/amal-club" className="self-start text-sm font-semibold text-limau hover:underline">
            ← {k.amal.kembali}
          </Link>
        }
        label={k.amal.kicker}
        title={p.title}
        lede={p.description && <p className="whitespace-pre-line">{p.description}</p>}
      />
      <Bagian innerClassName="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1.4fr)_1fr]">
        <section>
          <DetailLangsung initial={toView(p)} />
        </section>
        <aside>
          <Card className="space-y-3 lg:sticky lg:top-24">
            <h2 className="font-display text-xl font-semibold">{k.amal.donaturTerbaru}</h2>
            {donors.length === 0 ? (
              <p className="text-sm text-ink-soft">{k.amal.belumAda}</p>
            ) : (
              <ul className="divide-y divide-line text-sm">
                {donors.map((d) => (
                  <li key={d.id} className="flex justify-between gap-2 py-2">
                    <span>
                      <b>{d.name ?? k.amal.hambaAllah}</b>
                      <span className="block text-xs text-ink-soft">{tanggal(d.at, true)}</span>
                    </span>
                    <span className="font-semibold">{rupiah(d.amount)}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="text-xs text-ink-soft">{k.amal.diperbaruiOtomatis}</p>
          </Card>
        </aside>
      </Bagian>
    </HalamanPenuh>
  );
}
