import type { ReactNode } from "react";
import Link from "@/components/link";
import { k } from "@/content/kamus";

/** Kepala halaman editor acara: tautan kembali, judul, aksi. */
export function KepalaAcara({ judul, chip, aksi }: { judul: string; chip?: ReactNode; aksi?: ReactNode }) {
  return (
    <div className="space-y-3">
      <Link href="/host?tab=acara" className="text-sm font-semibold text-green-700 hover:underline">
        ← {k.host.acara.kembali}
      </Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-display min-w-0 flex-1 text-3xl font-black break-words">
          {judul} {chip}
        </h1>
        {aksi && <div className="flex flex-wrap gap-2">{aksi}</div>}
      </div>
    </div>
  );
}
