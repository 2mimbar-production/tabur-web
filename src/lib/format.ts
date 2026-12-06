import { program } from "@/config/program";
export const rupiah = (n: number) => "Rp" + Number(n).toLocaleString("id-ID");

export function tanggal(d: Date | string | null | undefined, withTime = false): string | null {
  if (!d) return null;
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toLocaleString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "long",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}

export function jam(d: Date | string): string {
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" });
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
}

export function randomCode(len = 8) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

export function orderId(prefix: "SDK" | "WKF" | "KLS") {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${randomCode(5)}`;
}

/** Nilai untuk <input type="datetime-local"> dalam WIB (Asia/Jakarta, UTC+7 tanpa musim panas). */
export function keInputWaktu(d: Date | null | undefined): string {
  return d ? new Date(d.getTime() + 7 * 3600_000).toISOString().slice(0, 16) : "";
}

/** Kebalikan keInputWaktu: "2026-12-12T08:00" dibaca sebagai WIB. Kosong → null; tidak sah → NaN Date. */
export function dariInputWaktu(v: FormDataEntryValue | null | undefined): Date | null {
  const s = String(v ?? "").trim();
  if (!s) return null;
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s) ? new Date(`${s}:00+07:00`) : new Date(NaN);
}

/** Nama panggilan: kata pertama nama, melewati sapaan peran seperti "Mentor" atau "Ustadz" (config program.sapaanDilewati). */
export function namaPanggilan(name: string): string {
  const kata = name.trim().split(/\s+/);
  while (kata.length > 1 && program.sapaanDilewati.includes(kata[0]!.toLowerCase())) kata.shift();
  return kata[0] ?? name;
}
