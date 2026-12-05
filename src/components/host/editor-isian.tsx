"use client";

import { useState } from "react";
import type { TicketField } from "@/db/schema";
import { k } from "@/content/kamus";
import { Notice, inputCls } from "@/components/ui";

type Jenis = TicketField["type"];
const JENIS: Jenis[] = ["radio", "select", "multi", "text", "textarea", "checkbox"];
const berpilihan = (t: Jenis) => t === "select" || t === "radio" || t === "multi";

/** Kunci jawaban dari label: huruf kecil + garis bawah, unik di antara kunci lain. */
function buatKunci(label: string, terpakai: Set<string>) {
  const dasar =
    label
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .replace(/^[0-9_]+/, "")
      .slice(0, 32) || "isian";
  let kunci = dasar;
  for (let i = 2; terpakai.has(kunci); i++) kunci = `${dasar}_${i}`;
  return kunci;
}

type Baris = TicketField & { _id: number; _kunciTetap: boolean; _pilihanTeks: string };
let urut = 0;
const keBaris = (f: TicketField, tetap: boolean): Baris => ({
  ...f,
  _id: ++urut,
  _kunciTetap: tetap,
  _pilihanTeks: (f.options ?? []).join("\n"),
});

/**
 * Editor isian tiket berbentuk form (keputusan #86), pengganti teks JSON.
 * Kunci jawaban pertanyaan lama tidak berubah walau labelnya diganti, supaya jawaban yang sudah masuk tetap terbaca.
 */
export function EditorIsian({
  name,
  awal,
  standar,
  jumlahTiket,
}: {
  name: string;
  awal: TicketField[];
  standar: TicketField[];
  jumlahTiket: number;
}) {
  const t = k.host.acara.isian;
  const [baris, setBaris] = useState<Baris[]>(() => awal.map((f) => keBaris(f, true)));

  const hasil: TicketField[] = (() => {
    const terpakai = new Set(baris.filter((b) => b._kunciTetap).map((b) => b.key));
    return baris
      .filter((b) => b.label.trim())
      .map((b) => {
        const key = b._kunciTetap ? b.key : buatKunci(b.label, terpakai);
        terpakai.add(key);
        const options = berpilihan(b.type)
          ? b._pilihanTeks
              .split("\n")
              .map((x) => x.trim())
              .filter(Boolean)
          : undefined;
        const f: TicketField = { key, label: b.label.trim(), type: b.type };
        if (options) f.options = options;
        if (b.required) f.required = true;
        if (options && b.otherOption && options.includes(b.otherOption)) f.otherOption = b.otherOption;
        if (b.hint?.trim()) f.hint = b.hint.trim();
        return f;
      });
  })();

  const ubah = (id: number, v: Partial<Baris>) => setBaris((bs) => bs.map((b) => (b._id === id ? { ...b, ...v } : b)));
  const geser = (i: number, d: -1 | 1) =>
    setBaris((bs) => {
      const j = i + d;
      if (j < 0 || j >= bs.length) return bs;
      const c = [...bs];
      [c[i], c[j]] = [c[j]!, c[i]!];
      return c;
    });

  return (
    <div className="space-y-3">
      <input type="hidden" name={name} value={JSON.stringify(hasil)} />
      <p className="text-sm text-ink-soft">{t.lede}</p>
      {jumlahTiket > 0 && <Notice>{t.sudahAdaTiket(jumlahTiket)}</Notice>}
      {baris.length === 0 && <p className="text-sm text-ink-soft">{t.kosong}</p>}
      <ol className="space-y-3">
        {baris.map((b, i) => {
          const pilihan = b._pilihanTeks
            .split("\n")
            .map((x) => x.trim())
            .filter(Boolean);
          const pre = `isian-${b._id}`;
          return (
            <li key={b._id} className="space-y-3 rounded-2xl border border-line bg-white p-3 sm:p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold tracking-wide text-ink-soft uppercase">{t.pertanyaanKe(i + 1)}</span>
                <span className="flex gap-1">
                  <IconBtn label={`${t.naik}: ${b.label || t.baru}`} onClick={() => geser(i, -1)} disabled={i === 0}>
                    ↑
                  </IconBtn>
                  <IconBtn
                    label={`${t.turun}: ${b.label || t.baru}`}
                    onClick={() => geser(i, 1)}
                    disabled={i === baris.length - 1}
                  >
                    ↓
                  </IconBtn>
                  <IconBtn
                    label={`${t.hapus}: ${b.label || t.baru}`}
                    onClick={() => setBaris((bs) => bs.filter((x) => x._id !== b._id))}
                    danger
                  >
                    ×
                  </IconBtn>
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-[1fr_12rem]">
                <div className="flex flex-col gap-1.5">
                  <label className="text-sm font-semibold" htmlFor={`${pre}-label`}>
                    {t.pertanyaan}
                  </label>
                  <input
                    id={`${pre}-label`}
                    value={b.label}
                    onChange={(e) => ubah(b._id, { label: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-sm font-semibold" htmlFor={`${pre}-jenis`}>
                    {t.jenis}
                  </label>
                  <select
                    id={`${pre}-jenis`}
                    value={b.type}
                    onChange={(e) => ubah(b._id, { type: e.target.value as Jenis })}
                    className={inputCls}
                  >
                    {JENIS.map((j) => (
                      <option key={j} value={j}>
                        {t.jenisNama[j]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              {berpilihan(b.type) && (
                <div className="grid gap-3 sm:grid-cols-[1fr_14rem]">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-sm font-semibold" htmlFor={`${pre}-pilihan`}>
                      {t.pilihan}
                    </label>
                    <textarea
                      id={`${pre}-pilihan`}
                      rows={Math.min(8, Math.max(3, pilihan.length + 1))}
                      value={b._pilihanTeks}
                      onChange={(e) => ubah(b._id, { _pilihanTeks: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-sm font-semibold" htmlFor={`${pre}-lainnya`}>
                      {t.lainnya}
                    </label>
                    <select
                      id={`${pre}-lainnya`}
                      value={b.otherOption && pilihan.includes(b.otherOption) ? b.otherOption : ""}
                      onChange={(e) => ubah(b._id, { otherOption: e.target.value || undefined })}
                      className={inputCls}
                    >
                      <option value="">{t.tanpaLainnya}</option>
                      {pilihan.map((p) => (
                        <option key={p}>{p}</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-semibold" htmlFor={`${pre}-hint`}>
                  {t.petunjuk}
                </label>
                <input
                  id={`${pre}-hint`}
                  value={b.hint ?? ""}
                  onChange={(e) => ubah(b._id, { hint: e.target.value })}
                  className={inputCls}
                />
              </div>
              <label className="flex items-center gap-2 text-sm font-semibold">
                <input
                  type="checkbox"
                  checked={!!b.required}
                  onChange={(e) => ubah(b._id, { required: e.target.checked })}
                  className="size-5 accent-green-700"
                />
                {t.wajib}
              </label>
            </li>
          );
        })}
      </ol>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setBaris((bs) => [...bs, keBaris({ key: "", label: "", type: "text" }, false)])}
          className="min-h-11 rounded-full border border-line bg-white px-4 text-sm font-bold"
        >
          + {t.tambah}
        </button>
        <button
          type="button"
          onClick={() => {
            if (baris.length === 0 || window.confirm(t.pakaiStandarKonfirmasi))
              setBaris(standar.map((f) => keBaris(f, true)));
          }}
          className="min-h-11 rounded-full px-4 text-sm font-bold text-green-700 hover:bg-mint"
        >
          {t.pakaiStandar}
        </button>
      </div>
    </div>
  );
}

function IconBtn({
  label,
  onClick,
  disabled,
  danger,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex size-10 items-center justify-center rounded-full text-lg disabled:opacity-30 ${
        danger ? "text-ink-soft hover:bg-red-50 hover:text-danger" : "text-ink-soft hover:bg-mint"
      }`}
    >
      {children}
    </button>
  );
}
