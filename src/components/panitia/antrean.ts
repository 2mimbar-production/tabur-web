/**
 * Penyimpanan laman panitia di HP (SPEC §6.1a butir 6): daftar tiket seminar dan
 * antrean pindaian yang belum terkirim. Disimpan per seminar per akun di localStorage.
 * Hanya berisi data yang memang boleh dilihat panitia (nama, kode, penanda).
 */
export type Status = "aktif" | "hadir" | "hangus";
export type ScanResult = "masuk" | "sudah" | "hangus" | "seminar_lain" | "tidak_dikenal";

export type RosterTicket = {
  id: string;
  code: string;
  name: string;
  status: Status;
  checkedInAt: string | null;
  checkedInById: string | null;
  checkedInByName: string | null;
  undangan: boolean;
  kebutuhan: string | null;
};

export type QueuedScan = { scanId: string; code?: string; ticketId?: string; scannedAt: string };

export type Stored = {
  tickets: RosterTicket[];
  counts: { hadir: number; total: number };
  serverTime: string | null;
  queue: QueuedScan[];
  savedAt: string;
};

const key = (slug: string, userId: string) => `tabur-panitia:${slug}:${userId}`;

export function load(slug: string, userId: string): Stored | null {
  try {
    const raw = localStorage.getItem(key(slug, userId));
    return raw ? (JSON.parse(raw) as Stored) : null;
  } catch {
    return null;
  }
}

export function save(slug: string, userId: string, data: Omit<Stored, "savedAt">) {
  try {
    localStorage.setItem(key(slug, userId), JSON.stringify({ ...data, savedAt: new Date().toISOString() }));
  } catch {
    // Penyimpanan penuh/diblokir: laman tetap jalan selama terbuka.
  }
}

export const normalizeCode = (raw: string) => {
  const s = raw.trim().toUpperCase();
  // QR berisi kode tiket; terima juga URL yang berakhir dengan kode.
  const m = s.match(/TBR-[A-Z0-9]+/);
  return m ? m[0] : s;
};

/** Gabungkan tiket dari server ke daftar lokal (berdasarkan id). */
export function merge(list: RosterTicket[], updates: RosterTicket[]): RosterTicket[] {
  if (updates.length === 0) return list;
  const map = new Map(list.map((t) => [t.id, t]));
  for (const u of updates) map.set(u.id, u);
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, "id"));
}

/**
 * Hasil pindaian dari daftar lokal (dipakai saat offline). Tiket seminar lain tidak ada
 * di daftar lokal sehingga terbaca "tidak dikenal" sampai online.
 */
export function resolveLocal(
  list: RosterTicket[],
  q: { code?: string; ticketId?: string },
  me: { id: string; name: string },
  now: Date,
): { result: ScanResult; ticket: RosterTicket | null; list: RosterTicket[] } {
  const t = q.ticketId ? list.find((x) => x.id === q.ticketId) : list.find((x) => x.code === q.code);
  if (!t) return { result: "tidak_dikenal", ticket: null, list };
  if (t.status === "hangus") return { result: "hangus", ticket: t, list };
  if (t.status === "hadir") return { result: "sudah", ticket: t, list };
  const updated: RosterTicket = {
    ...t,
    status: "hadir",
    checkedInAt: now.toISOString(),
    checkedInById: me.id,
    checkedInByName: me.name,
  };
  return { result: "masuk", ticket: updated, list: list.map((x) => (x.id === t.id ? updated : x)) };
}

/** Cari manual: kode tiket atau sebagian nama. */
export function search(list: RosterTicket[], q: string, limit = 8) {
  const term = q.trim().toLowerCase();
  if (term.length < 2) return [];
  return list.filter((t) => t.code.toLowerCase().includes(term) || t.name.toLowerCase().includes(term)).slice(0, limit);
}

export function countLocal(list: RosterTicket[]) {
  return { hadir: list.filter((t) => t.status === "hadir").length, total: list.length };
}

export function canUndo(t: RosterTicket, me: { id: string; isHost: boolean }, batalMenit: number, now: Date) {
  if (t.status !== "hadir") return false;
  if (me.isHost) return true;
  return (
    t.checkedInById === me.id &&
    !!t.checkedInAt &&
    now.getTime() - new Date(t.checkedInAt).getTime() <= batalMenit * 60_000
  );
}

export function newScanId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
