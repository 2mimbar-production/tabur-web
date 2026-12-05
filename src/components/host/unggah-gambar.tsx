"use client";

import { useState } from "react";
import { k } from "@/content/kamus";
import { cx } from "@/components/ui";

const MAKS_SISI = 1600;

/** Perkecil gambar di peramban (sisi terpanjang 1600 px, WebP) supaya unggahan ringan. */
async function perkecil(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const skala = Math.min(1, MAKS_SISI / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * skala);
  const h = Math.round(bmp.height * skala);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  c.getContext("2d")!.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/webp", 0.85));
  return blob ?? file;
}

/** Pilih dan unggah gambar sampul; nilai id disimpan di input tersembunyi `name`. */
export function UnggahGambar({ name, awal, judul }: { name: string; awal: string | null; judul: string }) {
  const g = k.host.acara.gambar;
  const [id, setId] = useState(awal);
  const [status, setStatus] = useState<"diam" | "unggah" | "gagal">("diam");
  const [pesan, setPesan] = useState<string | null>(null);

  async function pilih(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setStatus("unggah");
    setPesan(null);
    try {
      const blob = await perkecil(f).catch(() => f);
      const fd = new FormData();
      fd.append("file", blob, "gambar.webp");
      const r = await fetch("/api/gambar", { method: "POST", body: fd });
      const j = (await r.json().catch(() => ({}))) as { id?: string; error?: string };
      if (!r.ok || !j.id) throw new Error(j.error ?? g.gagal);
      setId(j.id);
      setStatus("diam");
    } catch (err) {
      setStatus("gagal");
      setPesan(err instanceof Error ? err.message : g.gagal);
    }
  }

  return (
    <div className="space-y-2">
      <input type="hidden" name={name} value={id ?? ""} />
      {id && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`/api/gambar/${id}`}
          alt={g.alt(judul)}
          className="aspect-[16/9] w-full max-w-md rounded-2xl border border-line object-cover"
        />
      )}
      <div className="flex flex-wrap items-center gap-2">
        <label
          className={cx(
            "inline-flex min-h-11 cursor-pointer items-center rounded-full border-2 border-green-700 px-4 text-sm font-bold text-green-700",
            status === "unggah" && "pointer-events-none opacity-60",
          )}
        >
          {status === "unggah" ? g.mengunggah : id ? g.ganti : g.unggah}
          <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={pilih} />
        </label>
        {id && (
          <button type="button" className="min-h-11 px-2 text-sm font-semibold text-danger" onClick={() => setId(null)}>
            {g.hapus}
          </button>
        )}
      </div>
      <p className="text-xs text-ink-soft">{g.hint}</p>
      {status === "gagal" && <p className="text-sm font-semibold text-danger">{pesan}</p>}
    </div>
  );
}
