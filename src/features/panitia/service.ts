import "server-only";
import { and, asc, count, eq, gt, ilike, inArray, ne, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { checkinScans, donations, seminarStaff, seminars, tickets, users, type Seminar, type User } from "@/db/schema";
import { can, ForbiddenError } from "@/lib/auth/permissions";
import { track } from "@/lib/analytics";
import { program } from "@/config/program";
import { k } from "@/content/kamus";
import { notify } from "@/features/notifikasi/notify";

/**
 * Laman panitia (SPEC §6.1a). Panitia adalah penugasan per seminar, bukan peran utama.
 * Penugasan "berakhir" saat seminar berstatus `selesai`: baris tidak dihapus, hanya disaring.
 * Host/owner (kemampuan `seminar.checkin`) boleh membuka laman panitia seminar mana pun.
 *
 * TODO(produser): daftar di tempat (walk-in) belum diputuskan, sengaja tidak dibangun.
 */

export type ScanResult = "masuk" | "sudah" | "hangus" | "seminar_lain" | "tidak_dikenal";

/** Data tiket yang boleh dilihat panitia: nama, kode, dan penanda. Tanpa email/WA/tanggal lahir/jawaban lain. */
export type RosterTicket = {
  id: string;
  code: string;
  name: string;
  status: "aktif" | "hadir" | "hangus";
  checkedInAt: string | null;
  checkedInById: string | null;
  checkedInByName: string | null;
  undangan: boolean;
  kebutuhan: string | null;
};

export type StaffAccess = { seminar: Seminar; isHost: boolean };

export const isHostLike = (u: Pick<User, "role">) => can(u.role, "seminar.checkin");

/** Hak membuka laman panitia untuk seminar tertentu. null = ditolak. */
export async function staffAccess(user: User, slug: string): Promise<StaffAccess | null> {
  const [seminar] = await db.select().from(seminars).where(eq(seminars.slug, slug)).limit(1);
  if (!seminar) return null;
  if (isHostLike(user)) return { seminar, isHost: true };
  if (seminar.status === "selesai") return null;
  const [a] = await db
    .select({ id: seminarStaff.id })
    .from(seminarStaff)
    .where(and(eq(seminarStaff.seminarId, seminar.id), eq(seminarStaff.userId, user.id)))
    .limit(1);
  return a ? { seminar, isHost: false } : null;
}

export async function assertStaffAccess(user: User, slug: string) {
  const a = await staffAccess(user, slug);
  if (!a) throw new ForbiddenError(k.panitia.ditolak);
  return a;
}

/** Seminar tempat user ditugaskan sebagai panitia (yang belum ditutup). */
export async function activeAssignments(userId: string) {
  return db
    .select({ id: seminars.id, slug: seminars.slug, title: seminars.title, status: seminars.status })
    .from(seminarStaff)
    .innerJoin(seminars, eq(seminars.id, seminarStaff.seminarId))
    .where(and(eq(seminarStaff.userId, userId), ne(seminars.status, "selesai")))
    .orderBy(asc(seminars.createdAt));
}

/** Seminar yang bisa dibuka di /panitia: host/owner → semua yang belum selesai; lainnya → penugasan aktif. */
export async function panitiaSeminars(user: User) {
  if (isHostLike(user)) {
    return db
      .select({ id: seminars.id, slug: seminars.slug, title: seminars.title, status: seminars.status })
      .from(seminars)
      .where(ne(seminars.status, "selesai"))
      .orderBy(asc(seminars.createdAt));
  }
  return activeAssignments(user.id);
}

function kebutuhanText(answers: Record<string, string | boolean>) {
  const v = answers.kebutuhan_khusus;
  if (typeof v !== "string" || !v.trim()) return null;
  const lain = answers.kebutuhan_khusus_lainnya;
  return typeof lain === "string" && lain.trim() ? `${v} (${lain.trim()})` : v;
}

/** Daftar tiket seminar untuk disimpan di HP panitia. `since` → hanya yang berubah. */
export async function roster(seminarId: string, since?: Date): Promise<RosterTicket[]> {
  const by = alias(users, "pemindai");
  const rows = await db
    .select({
      id: tickets.id,
      code: tickets.code,
      name: users.name,
      status: tickets.status,
      checkedInAt: tickets.checkedInAt,
      checkedInById: tickets.checkedInBy,
      checkedInByName: by.name,
      answers: tickets.answers,
      userId: tickets.userId,
    })
    .from(tickets)
    .innerJoin(users, eq(users.id, tickets.userId))
    .leftJoin(by, eq(by.id, tickets.checkedInBy))
    .where(and(eq(tickets.seminarId, seminarId), since ? gt(tickets.updatedAt, since) : undefined))
    .orderBy(asc(users.name));
  const invited = new Set(
    rows.length
      ? (
          await db
            .select({ userId: donations.userId, ticketId: donations.ticketId })
            .from(donations)
            .where(
              and(
                eq(donations.inviteEligible, true),
                or(
                  eq(donations.seminarId, seminarId),
                  inArray(
                    donations.ticketId,
                    rows.map((r) => r.id),
                  ),
                ),
              ),
            )
        ).map((d) => d.userId)
      : [],
  );
  return rows.map((r) => ({
    id: r.id,
    code: r.code,
    name: r.name,
    status: r.status,
    checkedInAt: r.checkedInAt?.toISOString() ?? null,
    checkedInById: r.checkedInById,
    checkedInByName: r.checkedInByName,
    undangan: invited.has(r.userId),
    kebutuhan: kebutuhanText(r.answers),
  }));
}

export async function counts(seminarId: string) {
  const [r] = await db
    .select({
      total: count(),
      hadir: sql<number>`count(*) filter (where ${tickets.status} = 'hadir')`.mapWith(Number),
    })
    .from(tickets)
    .where(eq(tickets.seminarId, seminarId));
  return { hadir: r?.hadir ?? 0, total: r?.total ?? 0 };
}

export type ScanInput = {
  scanId: string;
  code?: string;
  ticketId?: string;
  /** Waktu pindaian di HP (untuk antrean offline). */
  scannedAt?: string | number | Date;
};

export type ScanOutcome = { scanId: string; result: ScanResult; ticket: RosterTicket | null };

function clampScannedAt(v: ScanInput["scannedAt"], now: Date) {
  const d = v === undefined ? now : new Date(v);
  if (Number.isNaN(d.getTime()) || d > now) return now;
  const min = new Date(now.getTime() - program.panitia.maksUmurPindaianJam * 3600_000);
  return d < min ? min : d;
}

async function ticketView(seminarId: string, ticketId: string) {
  const list = await roster(seminarId);
  return list.find((t) => t.id === ticketId) ?? null;
}

/**
 * Proses satu pindaian (QR atau "Tandai hadir"). Idempoten berdasarkan `scanId`.
 * Bila tiket sudah hadir tetapi pindaian ini lebih awal (antrean offline), catatan diganti
 * dengan pindaian paling awal.
 */
export async function processScan(staff: User, seminarId: string, input: ScanInput, now = new Date()) {
  const scanId = String(input.scanId ?? "").slice(0, 80);
  if (!scanId) throw new Error(k.panitia.pindaianTidakSah);

  const [done] = await db.select().from(checkinScans).where(eq(checkinScans.scanId, scanId)).limit(1);
  if (done) {
    return {
      scanId,
      result: done.result as ScanResult,
      ticket: done.ticketId ? await ticketView(seminarId, done.ticketId) : null,
    } satisfies ScanOutcome;
  }

  const scannedAt = clampScannedAt(input.scannedAt, now);
  const code = input.code?.trim().toUpperCase();
  const [t] = input.ticketId
    ? await db.select().from(tickets).where(eq(tickets.id, input.ticketId)).limit(1)
    : code
      ? await db.select().from(tickets).where(eq(tickets.code, code)).limit(1)
      : [];

  let result: ScanResult;
  if (!t) result = "tidak_dikenal";
  else if (t.seminarId !== seminarId) result = "seminar_lain";
  else if (t.status === "hangus") result = "hangus";
  else {
    const [won] = await db
      .update(tickets)
      .set({ status: "hadir", checkedInAt: scannedAt, checkedInBy: staff.id })
      .where(and(eq(tickets.id, t.id), eq(tickets.status, "aktif")))
      .returning({ id: tickets.id });
    if (won) {
      result = "masuk";
      await track("ticket.checked_in", { seminarId, staffId: staff.id }, t.userId);
    } else {
      // Sudah hadir. Pindaian offline yang lebih awal menggantikan catatan.
      const [earlier] = await db
        .update(tickets)
        .set({ checkedInAt: scannedAt, checkedInBy: staff.id })
        .where(and(eq(tickets.id, t.id), eq(tickets.status, "hadir"), gt(tickets.checkedInAt, scannedAt)))
        .returning({ id: tickets.id });
      result = earlier ? "masuk" : "sudah";
    }
  }

  // Pindaian tiket seminar lain tidak menyimpan id tiket, agar data seminar lain tidak bocor.
  const storedTicketId = t && t.seminarId === seminarId ? t.id : null;
  await db
    .insert(checkinScans)
    .values({ scanId, ticketId: storedTicketId, staffId: staff.id, result, scannedAt })
    .onConflictDoNothing();
  return {
    scanId,
    result,
    ticket: storedTicketId ? await ticketView(seminarId, storedTicketId) : null,
  } satisfies ScanOutcome;
}

export class UndoError extends Error {}

/** Batalkan check-in: panitia yang sama dalam batas menit, atau host/owner kapan saja. */
export async function undoCheckin(actor: User, seminarId: string, ticketId: string, now = new Date()) {
  const [t] = await db
    .select()
    .from(tickets)
    .where(and(eq(tickets.id, ticketId), eq(tickets.seminarId, seminarId)))
    .limit(1);
  if (!t || t.status !== "hadir") throw new UndoError(k.panitia.batalBukanHadir);
  const host = isHostLike(actor);
  const fresh =
    t.checkedInBy === actor.id &&
    !!t.checkedInAt &&
    now.getTime() - t.checkedInAt.getTime() <= program.panitia.batalMenit * 60_000;
  if (!host && !fresh) throw new UndoError(k.panitia.batalTidakBoleh);
  const [s] = await db.select({ status: seminars.status }).from(seminars).where(eq(seminars.id, seminarId));
  // Seminar yang sudah ditutup: tiket yang batal hadir ikut hangus (SPEC §6.1 butir 6).
  await db
    .update(tickets)
    .set({ status: s?.status === "selesai" ? "hangus" : "aktif", checkedInAt: null, checkedInBy: null })
    .where(eq(tickets.id, t.id));
  await track("ticket.checkin_undone", { seminarId, staffId: actor.id }, t.userId);
  return ticketView(seminarId, t.id);
}

// ── Dashboard host: kelola panitia ───────────────────

export async function listStaff(seminarId: string) {
  return db
    .select({ userId: users.id, name: users.name, email: users.email, role: users.role, at: seminarStaff.createdAt })
    .from(seminarStaff)
    .innerJoin(users, eq(users.id, seminarStaff.userId))
    .where(eq(seminarStaff.seminarId, seminarId))
    .orderBy(asc(users.name));
}

export async function searchAccounts(q: string, limit = 8) {
  const term = q.trim();
  if (term.length < 2) return [];
  const like = `%${term.replace(/[%_\\]/g, (m) => `\\${m}`)}%`;
  return db
    .select({ id: users.id, name: users.name, email: users.email, role: users.role })
    .from(users)
    .where(or(ilike(users.name, like), ilike(users.email, like)))
    .orderBy(asc(users.name))
    .limit(limit);
}

/** Tugaskan panitia. Akun yang baru ditugaskan diberi tahu sekali (temuan simulasi S6); penugasan ulang diabaikan. */
export async function addStaff(seminarId: string, userId: string, addedBy: string) {
  const baru = await db
    .insert(seminarStaff)
    .values({ seminarId, userId, addedBy })
    .onConflictDoNothing()
    .returning({ userId: seminarStaff.userId });
  if (baru.length === 0) return;
  const [s] = await db
    .select({ title: seminars.title, slug: seminars.slug })
    .from(seminars)
    .where(eq(seminars.id, seminarId));
  if (s) await notify(userId, { ...k.notif.ditugaskanPanitia(s.title), url: `/panitia/${s.slug}` });
}

export async function removeStaff(seminarId: string, userId: string) {
  await db.delete(seminarStaff).where(and(eq(seminarStaff.seminarId, seminarId), eq(seminarStaff.userId, userId)));
}

/** Daftar hadir terbaru (untuk tab Kehadiran host). */
export async function attendance(seminarId: string) {
  const list = await roster(seminarId);
  return list
    .filter((t) => t.status === "hadir")
    .sort((a, b) => (b.checkedInAt ?? "").localeCompare(a.checkedInAt ?? ""));
}

/** Pertanyaan untuk Ustadz Budi dari isian tiket satu seminar. */
export async function seminarQuestions(seminarId: string) {
  return db
    .select({ q: sql<string>`${tickets.answers}->>'pertanyaan'`, name: users.name })
    .from(tickets)
    .innerJoin(users, eq(users.id, tickets.userId))
    .where(and(eq(tickets.seminarId, seminarId), sql`coalesce(${tickets.answers}->>'pertanyaan', '') <> ''`))
    .orderBy(asc(tickets.createdAt));
}
