import "server-only";
import { and, count, eq, inArray, ne } from "drizzle-orm";
import { db, type Tx } from "@/db";
import {
  classes,
  donations,
  enrollments,
  seminars,
  tickets,
  type Seminar,
  type TicketField,
  type User,
} from "@/db/schema";
import { notifyMany } from "@/features/notifikasi/notify";
import { payments } from "@/integrations/payments";
import { track } from "@/lib/analytics";
import { orderId as makeOrderId, randomCode } from "@/lib/format";
import { k } from "@/content/kamus";
import { program } from "@/config/program";

export class TicketError extends Error {}

export async function getSeminarBySlug(slug: string) {
  const [s] = await db.select().from(seminars).where(eq(seminars.slug, slug)).limit(1);
  return s ?? null;
}

/**
 * Seminar yang ditonjolkan di Beranda: seminar kelas aktif bila ada, lalu seminar yang pendaftarannya
 * dibuka (paling dekat tanggalnya), lalu seminar terbaru yang bukan draf.
 */
export async function seminarUtama(classId?: string | null) {
  const rows = await db.select().from(seminars).where(ne(seminars.status, "draf"));
  const waktu = (s: Seminar) => s.startsAt?.getTime() ?? Number.MAX_SAFE_INTEGER;
  const terbuka = rows.filter((s) => s.status === "buka").sort((a, b) => waktu(a) - waktu(b));
  return (
    rows.find((s) => s.classId && s.classId === classId && s.status !== "selesai") ??
    terbuka[0] ??
    rows.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0] ??
    null
  );
}

export async function listOpenSeminars() {
  return db.select().from(seminars).where(ne(seminars.status, "draf")).orderBy(seminars.createdAt);
}

export async function ticketCount(seminarId: string, tx?: Tx) {
  const [r] = await (tx ?? db).select({ n: count() }).from(tickets).where(eq(tickets.seminarId, seminarId));
  return r?.n ?? 0;
}

export async function getUserTicket(seminarId: string, userId: string) {
  const [t] = await db
    .select()
    .from(tickets)
    .where(and(eq(tickets.seminarId, seminarId), eq(tickets.userId, userId)))
    .limit(1);
  return t ?? null;
}

/** Validasi isian khusus tiket sesuai konfigurasi seminar (ticket_fields). */
/** Validasi isian khusus tiket sesuai konfigurasi seminar (ticket_fields). */
export function validateAnswers(fields: TicketField[], raw: Record<string, unknown>) {
  const answers: Record<string, string | boolean> = {};
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  for (const f of fields) {
    const v = raw[f.key];
    if (f.type === "checkbox") {
      const b = v === true || v === "on" || v === "true";
      if (f.required && !b) throw new TicketError(k.tiket.errors.wajib(f.label));
      answers[f.key] = b;
      continue;
    }
    let picked: string[] = [];
    if (f.type === "multi") {
      const list = Array.isArray(v) ? v : typeof v === "string" && v ? v.split("|") : [];
      picked = list.map((x) => String(x).trim()).filter(Boolean);
      if (picked.some((x) => f.options && !f.options.includes(x)))
        throw new TicketError(k.tiket.errors.pilihan(f.label));
      if (f.required && picked.length === 0) throw new TicketError(k.tiket.errors.wajib(f.label));
      if (picked.length) answers[f.key] = picked.join(", ");
    } else {
      const s = str(v, f.type === "textarea" ? 2000 : 300);
      if (f.required && !s) throw new TicketError(k.tiket.errors.wajib(f.label));
      if (s && f.options && !f.options.includes(s)) throw new TicketError(k.tiket.errors.pilihan(f.label));
      if (s) answers[f.key] = s;
      if (s) picked = [s];
    }
    if (f.otherOption && picked.includes(f.otherOption)) {
      const other = str(raw[`${f.key}_lainnya`], 200);
      if (other) answers[`${f.key}_lainnya`] = other;
    }
  }
  return answers;
}

export type RegisterResult = { kind: "ticket"; ticketId: string } | { kind: "payment"; redirectUrl: string };

/**
 * Alur tiket (SPEC §6.1). Keputusan demo: bila memilih sedekah, tiket terbit
 * SETELAH sedekah lunas. Isian disimpan di donations.ticket_draft.
 */
export async function registerTicket(input: {
  user: User;
  seminarSlug: string;
  answers: Record<string, unknown>;
  agreeHangus: boolean;
  sedekah: number | null;
  utm: Record<string, string>;
}): Promise<RegisterResult> {
  const s = await getSeminarBySlug(input.seminarSlug);
  if (!s || s.status !== "buka") throw new TicketError(k.tiket.errors.tutup);
  if (!input.agreeHangus) throw new TicketError(k.tiket.errors.hangus);
  const answers = validateAnswers(s.ticketFields, input.answers);
  if (await getUserTicket(s.id, input.user.id)) throw new TicketError(k.tiket.errors.sudahPunya);
  if ((await ticketCount(s.id)) >= s.capacity) throw new TicketError(k.tiket.errors.penuh);

  if (input.sedekah && input.sedekah > 0) {
    const amount = Math.round(input.sedekah);
    if (amount < 1000 || amount > 100_000_000) throw new TicketError(k.tiket.errors.nominal);
    const oid = makeOrderId("SDK");
    await db.insert(donations).values({
      userId: input.user.id,
      seminarId: s.id,
      kind: "sedekah_tiket",
      amount,
      akadText: k.sedekah.akad,
      orderId: oid,
      status: "pending",
      ticketDraft: { answers, agreeHangus: true, utm: input.utm },
    });
    const tx = await payments.tarahum.createTransaction({
      orderId: oid,
      amount,
      customer: { firstName: input.user.name, email: input.user.email, phone: input.user.phone ?? undefined },
      items: [{ id: "sedekah-tiket", name: k.sedekah.itemName, price: amount, quantity: 1 }],
    });
    return { kind: "payment", redirectUrl: tx.redirectUrl };
  }

  const t = await issueTicket({ seminar: s, userId: input.user.id, answers, utm: input.utm });
  return { kind: "ticket", ticketId: t.id };
}

export async function issueTicket(input: {
  seminar: Seminar;
  userId: string;
  answers: Record<string, string | boolean>;
  utm?: Record<string, string>;
  tx?: Tx;
}) {
  const runner = input.tx ?? db;
  const [t] = await runner
    .insert(tickets)
    .values({
      seminarId: input.seminar.id,
      userId: input.userId,
      code: `TBR-${randomCode(6)}`,
      answers: input.answers,
      agreeHangus: true,
    })
    .onConflictDoNothing({ target: [tickets.seminarId, tickets.userId] })
    .returning();
  const ticket = t ?? (await getUserTicket(input.seminar.id, input.userId))!;
  if (t) {
    await track(
      "ticket.created",
      {
        seminarId: input.seminar.id,
        sumber: input.answers.sumber ?? null,
        pernahKajian: input.answers.pernah_kajian ?? null,
        utm: input.utm ?? {},
      },
      input.userId,
      input.tx,
    );
  }
  return ticket;
}

/** Dipanggil saat notifikasi sedekah tiket berstatus paid. */
export async function onSedekahPaid(donationId: string, tx: Tx) {
  const [d] = await tx.select().from(donations).where(eq(donations.id, donationId)).limit(1);
  if (!d || d.kind !== "sedekah_tiket") return;
  await tx.update(donations).set({ inviteEligible: true }).where(eq(donations.id, d.id));
  await track("donation.paid", { amount: d.amount, ticketId: d.ticketId }, d.userId, tx);
  if (!d.seminarId || d.ticketId) return;
  const [s] = await tx.select().from(seminars).where(eq(seminars.id, d.seminarId)).limit(1);
  if (!s) return;
  // Sedekah sudah lunas: tiket tetap diterbitkan walau kuota terisi saat pembayaran berlangsung.
  // TODO(produser): konfirmasi kebijakan bila kuota penuh di tengah pembayaran.
  const t = await issueTicket({
    seminar: s,
    userId: d.userId,
    answers: d.ticketDraft?.answers ?? {},
    utm: d.ticketDraft?.utm,
    tx,
  });
  await tx.update(donations).set({ ticketId: t.id }).where(eq(donations.id, d.id));
}

/** Tutup seminar: semua tiket aktif menjadi hangus (SPEC §6.1 butir 6). */
export async function closeSeminar(seminarId: string) {
  return db.transaction(async (tx) => {
    await tx.update(seminars).set({ status: "selesai" }).where(eq(seminars.id, seminarId));
    const expired = await tx
      .update(tickets)
      .set({ status: "hangus" })
      .where(and(eq(tickets.seminarId, seminarId), eq(tickets.status, "aktif")))
      .returning({ id: tickets.id, userId: tickets.userId });
    for (const t of expired) await track("ticket.expired", { seminarId }, t.userId, tx);
    await beritahuPenutupan(
      tx,
      seminarId,
      expired.map((t) => t.userId),
    );
    return expired.length;
  });
}

/**
 * Setelah seminar ditutup (temuan simulasi S7, S9): yang hadir diajak ke kelas lanjutan bila pendaftarannya dibuka
 * dan belum terdaftar; yang tiketnya hangus diberi tahu.
 */
async function beritahuPenutupan(tx: Tx, seminarId: string, hangus: string[]) {
  const [s] = await tx.select().from(seminars).where(eq(seminars.id, seminarId)).limit(1);
  if (!s) return;
  await notifyMany(hangus, { ...k.notif.tiketHangus(s.title), url: `/seminar/${s.slug}` }, tx);
  if (!s.classId) return;
  const [c] = await tx.select().from(classes).where(eq(classes.id, s.classId)).limit(1);
  if (!c || c.status !== "buka") return;
  const hadir = await tx
    .select({ userId: tickets.userId })
    .from(tickets)
    .where(and(eq(tickets.seminarId, seminarId), eq(tickets.status, "hadir")));
  const sudah = new Set(
    (await tx.select({ userId: enrollments.userId }).from(enrollments).where(eq(enrollments.classId, c.id))).map(
      (e) => e.userId,
    ),
  );
  await notifyMany(
    [...new Set(hadir.map((h) => h.userId))].filter((id) => !sudah.has(id)),
    { ...k.notif.ajakanKelas(s.title, c.title), url: `/kelas/${c.slug}` },
    tx,
  );
}

/** Undangan khusus: pemberi sedekah yang lunas untuk seminar ini. */
export async function inviteEligible(userId: string, seminarId: string) {
  const [d] = await db
    .select({ id: donations.id })
    .from(donations)
    .where(and(eq(donations.userId, userId), eq(donations.seminarId, seminarId), eq(donations.inviteEligible, true)))
    .limit(1);
  return !!d;
}

export async function seminarStats(seminarIds: string[]) {
  if (seminarIds.length === 0) return {};
  const rows = await db
    .select({ seminarId: tickets.seminarId, status: tickets.status, n: count() })
    .from(tickets)
    .where(inArray(tickets.seminarId, seminarIds))
    .groupBy(tickets.seminarId, tickets.status);
  const out: Record<string, { aktif: number; hadir: number; hangus: number; total: number }> = {};
  for (const r of rows) {
    const o = (out[r.seminarId] ??= { aktif: 0, hadir: 0, hangus: 0, total: 0 });
    o[r.status] = r.n;
    o.total += r.n;
  }
  return out;
}

export const sedekahOptions = program.sedekahOptions;
