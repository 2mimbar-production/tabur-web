"use client";

import { useState } from "react";
import { k } from "@/content/kamus";
import { program } from "@/config/program";
import { cx } from "@/components/ui";

/**
 * Unggah berkas karya (keputusan #111). Word dan txt: teksnya dimasukkan ke kotak isi `targetId`.
 * PDF: hanya lampiran. Id berkas dikirim bersama formulir lewat input tersembunyi `fileId`.
 */
export function UnggahBerkasKarya({ targetId, className }: { targetId: string; className?: string }) {
  const [berkas, setBerkas] = useState<{ id: string; name: string; pesan: string } | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const t = k.berkas;
  const inputId = `${targetId}-berkas`;

  async function pilih(file: File | undefined) {
    if (!file) return;
    setGalat(null);
    setSibuk(true);
    try {
      const fd = new FormData();
      fd.set("file", file);
      const res = await fetch("/api/berkas-karya", { method: "POST", body: fd });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        setGalat(j.error ?? t.errors.gagal);
        return;
      }
      if (typeof j.teks === "string") {
        const area = document.getElementById(targetId) as HTMLTextAreaElement | null;
        if (area) {
          area.value = j.teks;
          area.dispatchEvent(new Event("input", { bubbles: true }));
        }
      }
      setBerkas({ id: j.id, name: j.name, pesan: j.teks === null ? t.pdf(j.name) : t.terisi(j.name) });
    } catch {
      setGalat(t.errors.gagal);
    } finally {
      setSibuk(false);
    }
  }

  return (
    <div className={cx("space-y-1.5 text-sm", className)}>
      <label htmlFor={inputId} className="font-semibold">
        {t.label}
      </label>
      <input
        id={inputId}
        type="file"
        accept={program.berkasKarya.ekstensi.map((e) => `.${e}`).join(",")}
        disabled={sibuk}
        onChange={(e) => pilih(e.target.files?.[0])}
        className="block w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-mint file:px-4 file:py-2 file:font-semibold file:text-green-700"
      />
      <p className="text-xs text-ink-soft">{sibuk ? t.mengunggah : t.bantuan(program.berkasKarya.maksMb)}</p>
      {berkas && (
        <div
          role="status"
          className="flex flex-wrap items-center gap-2 rounded-xl bg-mint px-3 py-2 text-xs text-green-700"
        >
          <input type="hidden" name="fileId" value={berkas.id} />
          <span className="min-w-0 flex-1">{berkas.pesan}</span>
          <button type="button" className="font-semibold underline" onClick={() => setBerkas(null)}>
            {t.hapus}
          </button>
        </div>
      )}
      {galat && (
        <p role="alert" className="text-xs font-semibold text-danger">
          {galat}
        </p>
      )}
    </div>
  );
}
