"use client";

import Link from "@/components/link";
import { useEffect, useState } from "react";
import { k } from "@/content/kamus";
import { program as cfg } from "@/config/program";
import { rupiah, tanggal } from "@/lib/format";
import { ButtonLink, Card, Chip, cx } from "@/components/ui";

/** Bentuk data publik program (sama dengan ProgramView di features/amal/service). */
export type ProgramPublik = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  status: "draf" | "tampil" | "selesai";
  target: number;
  collected: number;
  percent: number;
  donorCount: number;
  lastTransactionAt: string | null;
  milestones: { name: string; target: number; reached: boolean }[];
  nextMilestone: { name: string; target: number } | null;
  updatedAt: string;
};

const fmtPct = (n: number) => n.toLocaleString("id-ID", { maximumFractionDigits: 1 });

/** Progress bar dengan penanda milestone. */
export function MilestoneBar({ p }: { p: ProgramPublik }) {
  const pct = Math.max(0, Math.min(100, p.target > 0 ? (p.collected / p.target) * 100 : 0));
  return (
    <div className="relative pt-1 pb-1">
      <div
        role="progressbar"
        aria-label={`${k.amal.terkumpul} ${p.title}`}
        aria-valuenow={Math.round(pct)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuetext={`${rupiah(p.collected)} / ${rupiah(p.target)}`}
        className="h-3 w-full overflow-hidden rounded-full bg-mint"
      >
        <div
          className="h-full rounded-full bg-green-600 transition-[width] duration-700"
          style={{ width: `${pct}%` }}
        />
      </div>
      {p.milestones.map((m) => {
        const left = Math.min(100, (m.target / (p.target || 1)) * 100);
        if (left >= 100) return null;
        return (
          <span
            key={m.name}
            aria-hidden
            title={m.name}
            className={cx(
              "absolute top-0 h-5 w-1 -translate-x-1/2 rounded-full",
              m.reached ? "bg-green-700" : "bg-ink-soft/40",
            )}
            style={{ left: `${left}%` }}
          />
        );
      })}
    </div>
  );
}

export function Angka({ p }: { p: ProgramPublik }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
      <div>
        <div className="text-xs text-ink-soft">{k.amal.terkumpul}</div>
        <div className="font-display text-2xl font-black tabular-nums" data-testid="terkumpul">
          {rupiah(p.collected)}
        </div>
      </div>
      <div className="text-sm sm:text-right">
        <div className="font-bold text-green-700" data-testid="persen">
          {k.amal.pencapaian(fmtPct(p.percent))}
        </div>
        <div className="text-ink-soft">
          {k.amal.target} {rupiah(p.target)}
        </div>
      </div>
    </div>
  );
}

export function Perkembangan({ p }: { p: ProgramPublik }) {
  return (
    <p className="text-xs text-ink-soft">
      {k.amal.donatur(p.donorCount)} ·{" "}
      {p.lastTransactionAt ? k.amal.terakhir(tanggal(p.lastTransactionAt, true) ?? "") : k.amal.belumAda}
    </p>
  );
}

export function NextMilestone({ p }: { p: ProgramPublik }) {
  if (p.milestones.length === 0) return null;
  return (
    <p className="text-sm">
      {p.nextMilestone
        ? k.amal.berikutnya(p.nextMilestone.name, rupiah(Math.max(0, p.nextMilestone.target - p.collected)))
        : k.amal.semuaTercapai}
    </p>
  );
}

export function TombolBeramal({ p, className }: { p: ProgramPublik; className?: string }) {
  if (p.status === "selesai") return <Chip>{k.amal.selesai}</Chip>;
  return (
    <ButtonLink href={`/amal-club/${p.slug}/beramal`} prefetch={false} className={className}>
      {k.amal.beramal}
    </ButtonLink>
  );
}

export function KartuProgram({ p }: { p: ProgramPublik }) {
  return (
    <Card className="space-y-4" data-program={p.slug}>
      <div>
        <h2 className="font-display text-xl font-black">
          <Link href={`/amal-club/${p.slug}`} className="hover:underline">
            {p.title}
          </Link>
        </h2>
        {p.description && <p className="mt-1 line-clamp-3 text-sm text-ink-soft">{p.description}</p>}
      </div>
      <Angka p={p} />
      <MilestoneBar p={p} />
      <NextMilestone p={p} />
      <Perkembangan p={p} />
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <TombolBeramal p={p} className="w-full sm:w-auto" />
        <Link
          href={`/amal-club/${p.slug}`}
          className="text-center text-sm font-semibold text-green-700 hover:underline"
        >
          {k.amal.selengkapnya} →
        </Link>
      </div>
    </Card>
  );
}

/** Polling ringan ke /api/amal agar angka ikut berubah setelah webhook Tarahum masuk. */
function usePrograms(initial: ProgramPublik[], slug?: string) {
  const [list, setList] = useState(initial);
  useEffect(() => {
    let stop = false;
    const load = async () => {
      if (document.visibilityState === "hidden") return;
      try {
        const res = await fetch(`/api/amal${slug ? `?slug=${encodeURIComponent(slug)}` : ""}`, { cache: "no-store" });
        if (!res.ok || stop) return;
        const data = (await res.json()) as { programs: ProgramPublik[] };
        setList(data.programs);
      } catch {
        /* coba lagi nanti */
      }
    };
    const t = setInterval(load, cfg.amalPollMs);
    document.addEventListener("visibilitychange", load);
    return () => {
      stop = true;
      clearInterval(t);
      document.removeEventListener("visibilitychange", load);
    };
  }, [slug]);
  return list;
}

export function DaftarProgramLangsung({ initial }: { initial: ProgramPublik[] }) {
  const list = usePrograms(initial);
  if (list.length === 0) return <p className="text-ink-soft">{k.amal.kosong}</p>;
  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {list.map((p) => (
        <li key={p.id}>
          <KartuProgram p={p} />
        </li>
      ))}
    </ul>
  );
}

/** Ringkasan + milestone di halaman detail, ikut diperbarui otomatis. */
export function DetailLangsung({ initial }: { initial: ProgramPublik }) {
  const p = usePrograms([initial], initial.slug)[0] ?? initial;
  return (
    <div className="space-y-4">
      <Card className="space-y-4">
        <Angka p={p} />
        <MilestoneBar p={p} />
        <NextMilestone p={p} />
        <Perkembangan p={p} />
        <TombolBeramal p={p} className="w-full" />
        <p className="text-xs text-ink-soft">{k.amal.beramalHint}</p>
      </Card>
      {p.milestones.length > 0 && (
        <section>
          <h2 className="font-display mb-3 text-xl font-black">{k.amal.milestone}</h2>
          <ol className="space-y-2">
            {p.milestones.map((m, i) => (
              <li key={m.name}>
                <Card className="flex items-center justify-between gap-3 p-4">
                  <span>
                    <b>
                      {i + 1}. {m.name}
                    </b>
                    <span className="block text-xs text-ink-soft">{rupiah(m.target)}</span>
                  </span>
                  {m.reached && <Chip>{k.amal.tercapai}</Chip>}
                </Card>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
