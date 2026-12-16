import Link from "@/components/link";
import type { ComponentProps, ReactNode } from "react";
import { k } from "@/content/kamus";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

type Variant = "primary" | "secondary" | "ghost" | "light" | "outline-light" | "danger" | "navy";
const variants: Record<Variant, string> = {
  primary: "bg-green-700 text-white hover:bg-green-600 disabled:bg-ink-soft/40",
  secondary: "bg-white text-green-700 border border-line hover:bg-mint disabled:text-ink-soft",
  ghost: "text-green-700 hover:bg-mint",
  light: "bg-limau text-arang hover:bg-limau-terang",
  "outline-light": "border border-white/70 text-white hover:bg-white/10",
  danger: "bg-white text-danger border border-danger/30 hover:bg-red-50",
  navy: "bg-kh-navy text-white hover:bg-[#173b4b]",
};
const base =
  "inline-flex items-center justify-center gap-2 rounded-md font-display font-semibold tracking-normal transition-colors disabled:cursor-not-allowed min-h-11 px-5 text-sm";

export function Button({ variant = "primary", className, ...p }: ComponentProps<"button"> & { variant?: Variant }) {
  return <button className={cx(base, variants[variant], className)} {...p} />;
}

export function ButtonLink({
  variant = "primary",
  className,
  ...p
}: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link className={cx(base, variants[variant], className)} {...p} />;
}

export function Card({ className, ...p }: ComponentProps<"div">) {
  return <div className={cx("rounded-[12px] border border-line bg-white p-5 sm:p-6", className)} {...p} />;
}

export function Chip({
  className,
  tone = "mint",
  ...p
}: ComponentProps<"span"> & { tone?: "mint" | "warn" | "dark" | "navy" | "red" | "abu" }) {
  const tones = {
    mint: "bg-mint text-green-700",
    warn: "bg-warn-bg text-warn-ink",
    dark: "bg-white/15 text-white",
    navy: "bg-kh-navy text-white",
    red: "bg-red-50 text-danger",
    abu: "bg-line/70 text-ink-soft",
  };
  return (
    <span
      className={cx("inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold", tones[tone], className)}
      {...p}
    />
  );
}

/** Label "contoh" untuk harga, tanggal, atau angka dana contoh (SPEC §14). */
export function Contoh({ show = true }: { show?: boolean }) {
  if (!show) return null;
  return (
    <span className="ml-1 rounded-full bg-warn-bg px-2 py-0.5 align-middle text-[11px] font-bold text-warn-ink">
      {k.app.contoh}
    </span>
  );
}

export function PageTitle({
  kicker,
  title,
  lede,
  children,
}: {
  kicker?: ReactNode;
  title: ReactNode;
  lede?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {kicker && <div className="mb-2">{kicker}</div>}
        <h1 className="font-display text-3xl font-black sm:text-4xl">{title}</h1>
        {lede && <p className="mt-2 max-w-2xl text-ink-soft">{lede}</p>}
      </div>
      {children}
    </header>
  );
}

export function Notice({
  tone = "warn",
  children,
  className,
}: {
  tone?: "warn" | "mint" | "red";
  children: ReactNode;
  className?: string;
}) {
  const tones = {
    warn: "bg-warn-bg text-warn-ink border-warn/40",
    mint: "bg-mint text-green-700 border-leaf",
    red: "bg-red-50 text-danger border-danger/20",
  };
  return (
    <div role="status" className={cx("rounded-2xl border px-4 py-3 text-sm", tones[tone], className)}>
      {children}
    </div>
  );
}

export function Field({
  label,
  hint,
  children,
  htmlFor,
  className,
}: {
  label: ReactNode;
  hint?: ReactNode;
  children: ReactNode;
  htmlFor?: string;
  className?: string;
}) {
  return (
    <div className={cx("flex flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="text-sm font-semibold">
        {label}
      </label>
      {children}
      {hint && <p className="text-xs text-ink-soft">{hint}</p>}
    </div>
  );
}

export const inputCls =
  "w-full rounded-2xl border border-line bg-white px-4 py-3 text-base text-ink placeholder:text-ink-soft/70 focus:border-green-600 focus:outline-none";

export function Input(p: ComponentProps<"input">) {
  return <input {...p} className={cx(inputCls, p.className)} />;
}

export function Textarea(p: ComponentProps<"textarea">) {
  return <textarea {...p} className={cx(inputCls, "min-h-28", p.className)} />;
}

export function Select(p: ComponentProps<"select">) {
  return <select {...p} className={cx(inputCls, "appearance-auto", p.className)} />;
}

export function Checkbox({ label, ...p }: ComponentProps<"input"> & { label: ReactNode }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 text-sm">
      <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-green-700" {...p} />
      <span>{label}</span>
    </label>
  );
}

export function Stat({
  label,
  value,
  sub,
  className,
}: {
  label: ReactNode;
  value: ReactNode;
  sub?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx("rounded-[10px] border border-line bg-white p-4", className)}>
      <div className="text-xs font-semibold text-ink-soft">{label}</div>
      <div className="font-display mt-1 text-2xl font-black">{value}</div>
      {sub && <div className="mt-1 text-xs text-ink-soft">{sub}</div>}
    </div>
  );
}

export function Progress({
  value,
  max = 1,
  label,
  tone = "terang",
}: {
  value: number;
  max?: number;
  label: string;
  tone?: "terang" | "gelap";
}) {
  const pct = Math.max(0, Math.min(100, (value / (max || 1)) * 100));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cx("h-2.5 w-full overflow-hidden rounded-full", tone === "gelap" ? "bg-sage/15" : "bg-mint")}
    >
      <div
        className={cx("h-full rounded-full", tone === "gelap" ? "bg-limau" : "bg-green-600")}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  const ini = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 1)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  return (
    <span
      aria-hidden
      className={cx(
        "inline-flex size-10 items-center justify-center rounded-full bg-green-700 text-sm font-bold text-white",
        className,
      )}
    >
      {ini}
    </span>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-[10px] border border-dashed border-line bg-white/60 p-6 text-center text-sm text-ink-soft">
      {children}
    </div>
  );
}
