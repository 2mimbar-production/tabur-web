import { cx } from "@/components/ui";

/** Daftar syarat sebelum aksi kurasi (keputusan #113). ok=null berarti informasi, bukan syarat. */
export function DaftarSyarat({ judul, butir }: { judul: string; butir: { ok: boolean | null; teks: string }[] }) {
  return (
    <div className="rounded-2xl border border-line bg-white p-3">
      <p className="text-xs font-bold tracking-wide text-ink-soft uppercase">{judul}</p>
      <ul className="mt-2 grid gap-1 text-sm sm:grid-cols-2">
        {butir.map((b) => (
          <li key={b.teks} className="flex items-start gap-2">
            <span
              aria-hidden
              className={cx(
                "mt-0.5 grid size-5 shrink-0 place-items-center rounded-full text-xs font-black",
                b.ok === null
                  ? "bg-line/70 text-ink-soft"
                  : b.ok
                    ? "bg-mint text-green-700"
                    : "bg-warn-bg text-warn-ink",
              )}
            >
              {b.ok === null ? "i" : b.ok ? "✓" : "!"}
            </span>
            <span className={cx(b.ok === false && "font-semibold text-warn-ink")}>{b.teks}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
