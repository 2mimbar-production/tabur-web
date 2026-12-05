import type { ReactNode } from "react";
import { cx } from "@/components/ui";

/**
 * Tabel data untuk dashboard (keputusan #89). Di layar sempit tabel digeser mendatar;
 * kolom pertama tetap terlihat (sticky) supaya baris tetap bisa dikenali.
 */
export function Tabel({
  kolom,
  children,
  label,
  className,
  kosong,
}: {
  kolom: readonly ReactNode[];
  children: ReactNode;
  label: string;
  className?: string;
  /** Ditampilkan sebagai satu baris bila tidak ada data. */
  kosong?: ReactNode;
}) {
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className={cx("overflow-x-auto rounded-2xl border border-line bg-white focus:outline-green-600", className)}
    >
      <table
        className={cx(
          "w-full min-w-max border-collapse text-left text-sm",
          "[&_th]:px-3 [&_th]:py-2.5 [&_td]:px-3 [&_td]:py-2.5 [&_td]:align-top",
          "[&_tbody_tr]:border-t [&_tbody_tr]:border-line [&_tbody_tr:hover]:bg-mint/40",
          "[&_th:first-child]:sticky [&_th:first-child]:left-0 [&_th:first-child]:bg-cream",
          "[&_td:first-child]:sticky [&_td:first-child]:left-0 [&_td:first-child]:bg-white",
          "[&_td:first-child]:max-w-[11rem] [&_td:first-child]:whitespace-normal [&_td:first-child]:shadow-[1px_0_0_var(--color-line)]",
        )}
      >
        <thead className="bg-cream text-xs font-bold tracking-wide text-ink-soft uppercase">
          <tr>
            {kolom.map((k, i) => (
              <th key={i} scope="col" className="whitespace-nowrap">
                {k}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {children}
          {kosong && (
            <tr>
              <td colSpan={kolom.length} className="text-center text-ink-soft">
                {kosong}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
