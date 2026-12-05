"use client";

import { useState } from "react";
import type { RundownItem } from "@/db/schema";
import { k } from "@/content/kamus";
// Tanpa w-full dari inputCls: lebar diatur flex supaya baris muat di 360 px.
const kotak =
  "rounded-2xl border border-line bg-white px-3 py-3 text-base text-ink placeholder:text-ink-soft/70 focus:border-green-600 focus:outline-none";

/** Susunan acara seminar: baris jam + nama sesi, disimpan sebagai JSON di input tersembunyi. */
export function EditorRundown({ name, awal }: { name: string; awal: RundownItem[] }) {
  const r = k.host.acara.rundown;
  const [baris, setBaris] = useState<RundownItem[]>(awal);
  const ubah = (i: number, v: Partial<RundownItem>) => setBaris((b) => b.map((x, j) => (j === i ? { ...x, ...v } : x)));
  return (
    <div className="space-y-2">
      <input type="hidden" name={name} value={JSON.stringify(baris.filter((b) => b.acara.trim()))} />
      {baris.length === 0 && <p className="text-sm text-ink-soft">{r.kosong}</p>}
      <ol className="space-y-2">
        {baris.map((b, i) => (
          <li key={i} className="flex items-center gap-1.5">
            <input
              aria-label={`${r.waktu} ${i + 1}`}
              value={b.waktu}
              placeholder={r.waktuContoh}
              onChange={(e) => ubah(i, { waktu: e.target.value })}
              className={`${kotak} w-20 shrink-0`}
            />
            <input
              aria-label={`${r.acara} ${i + 1}`}
              value={b.acara}
              placeholder={r.acaraContoh}
              onChange={(e) => ubah(i, { acara: e.target.value })}
              className={`${kotak} w-0 min-w-0 flex-1`}
            />
            <button
              type="button"
              aria-label={`${r.hapus} ${i + 1}`}
              onClick={() => setBaris((x) => x.filter((_, j) => j !== i))}
              className="-mr-2 inline-flex size-10 shrink-0 items-center justify-center rounded-full text-xl text-ink-soft hover:bg-red-50 hover:text-danger"
            >
              ×
            </button>
          </li>
        ))}
      </ol>
      <button
        type="button"
        onClick={() => setBaris((x) => [...x, { waktu: "", acara: "" }])}
        className="min-h-11 rounded-full border border-line bg-white px-4 text-sm font-bold"
      >
        + {r.tambah}
      </button>
    </div>
  );
}
