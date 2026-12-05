import { cx } from "@/components/ui";

/** Teks panjang dari host: paragraf dipisah baris kosong, baris baru di dalam paragraf dipertahankan. */
export function Paragraf({ teks, className }: { teks: string; className?: string }) {
  const bagian = teks
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  return (
    <div className={cx("space-y-3", className)}>
      {bagian.map((p, i) => (
        <p key={i} className="whitespace-pre-line">
          {p}
        </p>
      ))}
    </div>
  );
}
