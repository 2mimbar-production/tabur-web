"use client";

import { useEffect, useState } from "react";
import { k } from "@/content/kamus";
import { program } from "@/config/program";
import { jam } from "@/lib/format";
import { Chip } from "@/components/ui";

type Row = {
  id: string;
  code: string;
  name: string;
  status: "aktif" | "hadir" | "hangus";
  checkedInAt: string | null;
  checkedInByName: string | null;
  undangan: boolean;
  kebutuhan: string | null;
};

/** Daftar hadir realtime untuk tab Kehadiran (polling API laman panitia, SPEC §6.1a). */
export function KehadiranLangsung({ slug }: { slug: string }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [counts, setCounts] = useState({ hadir: 0, total: 0 });

  useEffect(() => {
    let stop = false;
    const load = async () => {
      try {
        const res = await fetch(`/api/panitia/${encodeURIComponent(slug)}`, { cache: "no-store" });
        if (!res.ok || stop) return;
        const data = (await res.json()) as { tickets: Row[]; counts: { hadir: number; total: number } };
        setRows(
          data.tickets
            .filter((t) => t.status === "hadir")
            .sort((a, b) => (b.checkedInAt ?? "").localeCompare(a.checkedInAt ?? "")),
        );
        setCounts(data.counts);
      } catch {
        /* coba lagi di putaran berikut */
      }
    };
    load();
    const t = setInterval(load, program.pollIntervalMs);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [slug]);

  return (
    <div className="space-y-3">
      <p className="font-display text-3xl font-black tabular-nums" aria-live="polite">
        {k.panitia.hadirDari(counts.hadir, counts.total)}
      </p>
      {rows === null ? (
        <p className="text-sm text-ink-soft">{k.panitia.memuat}</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-ink-soft">{k.host.kehadiran.kosong}</p>
      ) : (
        <ul className="divide-y divide-line text-sm">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span>
                <b>{r.name}</b> <span className="font-mono text-xs text-ink-soft">{r.code}</span>
                {r.undangan && <Chip className="ml-2">{k.panitia.undangan}</Chip>}
              </span>
              <span className="text-ink-soft">
                {r.checkedInAt ? k.host.kehadiran.oleh(jam(r.checkedInAt), r.checkedInByName ?? "-") : ""}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
