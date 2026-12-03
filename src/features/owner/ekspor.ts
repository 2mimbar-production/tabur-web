import "server-only";
import { and, asc, count, eq, inArray, max, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  classActivity,
  classes,
  curation,
  enrollments,
  groups,
  seminars,
  tickets,
  users,
  works,
  type TicketField,
} from "@/db/schema";
import { k } from "@/content/kamus";

/**
 * Ekspor CSV untuk rekap internal (SPEC §8). Klasifikasi peserta dilakukan tim
 * secara manual dari file ini. Isi karya TIDAK pernah ikut diekspor (SPEC §6.4 butir 6):
 * hanya judul dan status.
 */

type Row = Record<string, string | number | null | undefined>;

export function toCsv(headers: string[], rows: Row[]) {
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? "" : String(v);
    // Cegah injeksi rumus spreadsheet (=, +, -, @).
    const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
    return /[",\n\r;]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  const lines = [headers.map(esc).join(","), ...rows.map((r) => headers.map((h) => esc(r[h])).join(","))];
  // BOM supaya Excel membaca UTF-8 dengan benar.
  return "﻿" + lines.join("\r\n") + "\r\n";
}

const h = k.ekspor.kolom;

function accountCols(u: typeof users.$inferSelect): Row {
  return {
    [h.nama]: u.name,
    [h.email]: u.email,
    [h.whatsapp]: u.phone,
    [h.gender]: u.gender ? k.akun.gender[u.gender] : "",
    [h.lahir]: u.birthDate,
    [h.kota]: u.city,
  };
}

function answerCols(fields: TicketField[], answers: Record<string, string | boolean> | null | undefined): Row {
  const out: Row = {};
  for (const f of fields) {
    const v = answers?.[f.key];
    out[f.label] = typeof v === "boolean" ? (v ? k.app.ya : k.app.tidak) : (v ?? "");
  }
  return out;
}

/** Per seminar: data akun, jawaban isian tiket, kehadiran. */
export async function exportSeminar(seminarId: string) {
  const [s] = await db.select().from(seminars).where(eq(seminars.id, seminarId)).limit(1);
  if (!s) return null;
  const rows = await db
    .select({ t: tickets, u: users })
    .from(tickets)
    .innerJoin(users, eq(users.id, tickets.userId))
    .where(eq(tickets.seminarId, seminarId))
    .orderBy(asc(users.name));
  const fieldHeaders = s.ticketFields.map((f) => f.label);
  const headers = [
    h.nama,
    h.email,
    h.whatsapp,
    h.gender,
    h.lahir,
    h.kota,
    h.kodeTiket,
    h.statusTiket,
    h.checkIn,
    ...fieldHeaders,
  ];
  const data = rows.map(({ t, u }) => ({
    ...accountCols(u),
    [h.kodeTiket]: t.code,
    [h.statusTiket]: k.tiket.status[t.status],
    [h.checkIn]: t.checkedInAt?.toISOString() ?? "",
    ...answerCols(s.ticketFields, t.answers),
  }));
  return { filename: `tabur-seminar-${s.slug}.csv`, csv: toCsv(headers, data) };
}

/**
 * Per kelas: data akun, jawaban isian tiket (seminar mana pun), kehadiran seminar,
 * progres video, kehadiran live, jumlah ide dan karya (judul saja), status kurasi,
 * dan jumlah karya mandiri setelah kelas.
 */
export async function exportClass(classId: string) {
  const [c] = await db.select().from(classes).where(eq(classes.id, classId)).limit(1);
  if (!c) return null;
  const members = await db
    .select({ e: enrollments, u: users, groupName: groups.name })
    .from(enrollments)
    .innerJoin(users, eq(users.id, enrollments.userId))
    .leftJoin(groups, eq(groups.id, enrollments.groupId))
    .where(eq(enrollments.classId, classId))
    .orderBy(asc(users.name));
  const userIds = members.map((m) => m.u.id);
  const eIds = members.map((m) => m.e.id);

  // Seminar pertama yang punya isian (untuk kolom jawaban).
  const [sem] = await db.select().from(seminars).orderBy(asc(seminars.createdAt)).limit(1);
  const fields = sem?.ticketFields ?? [];
  const tix = userIds.length
    ? await db.select().from(tickets).where(inArray(tickets.userId, userIds)).orderBy(asc(tickets.createdAt))
    : [];
  const acts = eIds.length
    ? await db
        .select({ e: classActivity.enrollmentId, type: classActivity.type, n: count() })
        .from(classActivity)
        .where(inArray(classActivity.enrollmentId, eIds))
        .groupBy(classActivity.enrollmentId, classActivity.type)
    : [];
  const classWorks = eIds.length
    ? await db
        .select({
          w: {
            id: works.id,
            title: works.title,
            enrollmentId: works.enrollmentId,
            award: works.award,
            reviewStatus: works.reviewStatus,
          },
          cu: curation,
        })
        .from(works)
        .leftJoin(curation, eq(curation.workId, works.id))
        .where(inArray(works.enrollmentId, eIds))
        .orderBy(asc(works.submittedAt))
    : [];
  const mandiri = userIds.length
    ? await db
        .select({ userId: works.userId, n: count(), last: max(works.submittedAt) })
        .from(works)
        .innerJoin(enrollments, and(eq(enrollments.userId, works.userId), eq(enrollments.classId, classId)))
        .where(and(eq(works.source, "mandiri"), sql`${works.submittedAt} >= ${enrollments.createdAt}`))
        .groupBy(works.userId)
    : [];

  const statusKurasi = (w: (typeof classWorks)[number]) => {
    if (w.w.award === "emas") return k.ekspor.kurasi.emas;
    if (w.w.award === "perak") return k.ekspor.kurasi.perak;
    if (w.cu?.pengampuPick) return k.ekspor.kurasi.pengampu;
    if (w.cu?.mentorPick) return k.ekspor.kurasi.mentor;
    return w.w.reviewStatus === "diperiksa" ? k.ekspor.kurasi.diperiksa : k.ekspor.kurasi.menunggu;
  };

  const headers = [
    h.nama,
    h.email,
    h.whatsapp,
    h.gender,
    h.lahir,
    h.kota,
    ...fields.map((f) => f.label),
    h.hadirSeminar,
    h.kelompok,
    h.tahap,
    h.videoTerakhir,
    h.videoDisimak,
    h.hadirLive,
    h.jumlahIde,
    h.jumlahKarya,
    h.judulKarya,
    h.statusKurasi,
    h.karyaMandiri,
  ];
  const data = members.map(({ e, u, groupName }) => {
    const t = tix.find((x) => x.userId === u.id);
    const a = (type: string) => acts.find((x) => x.e === e.id && x.type === type)?.n ?? 0;
    const ws = classWorks.filter((w) => w.w.enrollmentId === e.id);
    return {
      ...accountCols(u),
      ...answerCols(fields, t?.answers),
      [h.hadirSeminar]: t ? k.tiket.status[t.status] : k.ekspor.tanpaTiket,
      [h.kelompok]: groupName ?? "",
      [h.tahap]: e.stage ?? "",
      [h.videoTerakhir]: e.lastVideo ? `${e.lastVideo.videoId} (${e.lastVideo.percent}%)` : "",
      [h.videoDisimak]: a("video.progress"),
      [h.hadirLive]: a("live.attended"),
      [h.jumlahIde]: a("idea.submitted"),
      [h.jumlahKarya]: ws.length,
      [h.judulKarya]: ws.map((w) => w.w.title).join(" | "),
      [h.statusKurasi]: ws.map(statusKurasi).join(" | "),
      [h.karyaMandiri]: mandiri.find((m) => m.userId === u.id)?.n ?? 0,
    };
  });
  return { filename: `tabur-kelas-${c.slug}.csv`, csv: toCsv(headers, data) };
}
