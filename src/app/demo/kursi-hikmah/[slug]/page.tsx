import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, desc, eq, isNotNull } from "drizzle-orm";
import { db } from "@/db";
import { classActivity, seedTypes, seeds } from "@/db/schema";
import { requireUser } from "@/lib/auth/session";
import { k, tahapTanaman } from "@/content/kamus";
import { getClassBySlug, getEnrollment } from "@/features/kelas/service";
import { Chip } from "@/components/ui";
import { KhPanels } from "./kh-panels";

export const metadata = { title: k.kh.nama };

export default async function KhRuangKelas({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await requireUser(`/demo/kursi-hikmah/${slug}`);
  const c = await getClassBySlug(slug);
  if (!c) notFound();
  const e = await getEnrollment(c.id, user.id);
  const types = await db
    .select({ bidang: seedTypes.bidang, name: seedTypes.name })
    .from(seedTypes)
    .orderBy(asc(seedTypes.bidang));
  const plants = await db
    .select({ id: seeds.id, ayatRef: seeds.ayatRef, stage: seeds.stage, plotIndex: seeds.plotIndex })
    .from(seeds)
    .where(and(eq(seeds.userId, user.id), isNotNull(seeds.plotIndex)))
    .orderBy(desc(seeds.plantedAt));
  const recent = e
    ? await db
        .select()
        .from(classActivity)
        .where(eq(classActivity.enrollmentId, e.id))
        .orderBy(desc(classActivity.occurredAt))
        .limit(6)
    : [];

  return (
    <>
      <header className="bg-kh-navy text-white">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-4">
          <span className="font-display text-xl font-black tracking-tight">{k.kh.nama}</span>
          <Chip className="bg-leaf text-kh-navy">{k.kh.lencana}</Chip>
          <Link
            href="/kebun"
            className="ml-auto rounded-full border border-white/40 px-4 py-2 text-sm font-semibold hover:bg-white/10"
          >
            ← {k.kh.kembaliKeTabur}
          </Link>
        </div>
      </header>
      <p className="bg-warn-bg px-4 py-1.5 text-center text-xs text-warn-ink">{k.kh.tiruan}</p>
      <main className="mx-auto max-w-6xl px-4 py-6">
        <h1 className="font-display text-3xl font-black text-kh-navy sm:text-4xl">{c.title}</h1>
        <p className="mb-6 text-sm text-ink-soft">{e?.stage ?? k.kh.tahapList[0]}</p>
        {!e || e.status !== "terbuka" ? (
          <div className="rounded-2xl bg-white p-6">{k.kh.belumTerdaftar}</div>
        ) : (
          <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1.4fr)_1fr]">
            <KhPanels
              slug={c.slug}
              stage={e.stage}
              lastVideo={e.lastVideo}
              bidang={types}
              plants={plants.map((p) => ({ id: p.id, label: `${p.ayatRef} · ${tahapTanaman[p.stage]}` }))}
            />
            <aside className="space-y-4">
              <section className="rounded-[20px] bg-white p-4">
                <h2 className="mb-2 font-bold text-kh-navy">{k.chat.judul}</h2>
                <iframe src="/embed/chat" title={k.chat.judul} className="h-96 w-full rounded-xl border border-line" />
              </section>
              <section className="rounded-[20px] bg-white p-4">
                <h2 className="mb-2 font-bold text-kh-navy">{k.rapor.kegiatan}</h2>
                <ul className="space-y-1 text-sm">
                  {recent.map((r) => (
                    <li key={r.id} className="flex justify-between gap-2">
                      <code className="text-xs">{r.type}</code>
                      <span className="text-xs text-ink-soft">{r.occurredAt.toLocaleString("id-ID")}</span>
                    </li>
                  ))}
                </ul>
              </section>
              <section className="rounded-[20px] bg-white p-4">
                <h2 className="mb-2 font-bold text-kh-navy">{k.kh.saran}</h2>
                <ul className="space-y-2">
                  {k.kh.saranList.map((s) => (
                    <li key={s} className="rounded-xl bg-[#eef2f4] px-3 py-2 text-sm font-semibold">
                      {s} <span className="text-xs font-normal text-ink-soft">({k.app.contoh})</span>
                    </li>
                  ))}
                </ul>
              </section>
            </aside>
          </div>
        )}
      </main>
    </>
  );
}
