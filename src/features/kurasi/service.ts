import "server-only";
import { and, asc, count, desc, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  classActivity,
  classCuration,
  classes,
  curation,
  enrollments,
  groupCuration,
  groups,
  publications,
  reportNotes,
  users,
  works,
  type User,
} from "@/db/schema";
import { track } from "@/lib/analytics";
import { notifyMany } from "@/features/notifikasi/notify";
import { k } from "@/content/kamus";
import { can } from "@/lib/auth/permissions";
import { canMentorPick, canPengampuPick, canSendToPengampu } from "./rules";
import { awardFor } from "@/features/kebun/rules";
import { markReviewed } from "@/features/kebun/service";

export class CurationError extends Error {}

async function ensureGroupCuration(groupId: string) {
  await db.insert(groupCuration).values({ groupId }).onConflictDoNothing();
  const [gc] = await db.select().from(groupCuration).where(eq(groupCuration.groupId, groupId)).limit(1);
  return gc!;
}

async function ensureClassCuration(classId: string) {
  await db.insert(classCuration).values({ classId }).onConflictDoNothing();
  const [cc] = await db.select().from(classCuration).where(eq(classCuration.classId, classId)).limit(1);
  return cc!;
}

/** Data dashboard mentor: grup (milik sendiri, atau semua bila host/owner membaca). */
export async function mentorGroups(viewer: User) {
  const gs = await db
    .select({ g: groups, c: classes, mentor: users.name })
    .from(groups)
    .innerJoin(classes, eq(classes.id, groups.classId))
    .innerJoin(users, eq(users.id, groups.mentorId))
    .where(viewer.role === "mentor" ? eq(groups.mentorId, viewer.id) : sql`true`)
    .orderBy(asc(classes.cycleNo), asc(groups.name));
  const out = [];
  for (const { g, c, mentor } of gs) {
    const gc = await ensureGroupCuration(g.id);
    const cc = await ensureClassCuration(c.id);
    const members = await db
      .select({ e: enrollments, u: { id: users.id, name: users.name, username: users.username } })
      .from(enrollments)
      .innerJoin(users, eq(users.id, enrollments.userId))
      .where(eq(enrollments.groupId, g.id))
      .orderBy(asc(users.name));
    const eIds = members.map((m) => m.e.id);
    const ws = eIds.length
      ? await db
          .select({ w: works, cu: curation })
          .from(works)
          .leftJoin(curation, eq(curation.workId, works.id))
          .where(inArray(works.enrollmentId, eIds))
          .orderBy(desc(works.submittedAt))
      : [];
    const notes = eIds.length ? await db.select().from(reportNotes).where(inArray(reportNotes.enrollmentId, eIds)) : [];
    out.push({
      group: g,
      cls: c,
      mentorName: mentor,
      status: gc.status,
      classDecided: cc.status === "ditetapkan",
      members: members.map((m) => ({
        enrollmentId: m.e.id,
        user: m.u,
        classification: m.e.classification,
        stage: m.e.stage,
        note: notes.find((n) => n.enrollmentId === m.e.id)?.note ?? "",
        works: ws.filter((x) => x.w.enrollmentId === m.e.id).map((x) => ({ ...x.w, mentorPick: !!x.cu?.mentorPick })),
      })),
      pickCount: ws.filter((x) => x.cu?.mentorPick).length,
    });
  }
  return out;
}

async function groupOfWork(workId: string) {
  const [row] = await db
    .select({ w: works, e: enrollments, g: groups })
    .from(works)
    .innerJoin(enrollments, eq(enrollments.id, works.enrollmentId))
    .innerJoin(groups, eq(groups.id, enrollments.groupId))
    .where(eq(works.id, workId))
    .limit(1);
  return row ?? null;
}

export async function setMentorPick(mentor: User, workId: string, pick: boolean) {
  const row = await groupOfWork(workId);
  if (!row || row.g.mentorId !== mentor.id) throw new CurationError(k.kurasi.errors.bukanKelompokmu);
  const gc = await ensureGroupCuration(row.g.id);
  const [{ n }] = (await db
    .select({ n: count() })
    .from(curation)
    .innerJoin(works, eq(works.id, curation.workId))
    .innerJoin(enrollments, eq(enrollments.id, works.enrollmentId))
    .where(and(eq(enrollments.groupId, row.g.id), eq(curation.mentorPick, true)))) as [{ n: number }];
  const err = canMentorPick(gc.status, n, pick);
  if (err === "terkunci") throw new CurationError(k.kurasi.errors.terkunci);
  if (err === "batas") throw new CurationError(k.kurasi.errors.batasMentor);
  await db
    .insert(curation)
    .values({ workId, mentorPick: pick })
    .onConflictDoUpdate({ target: curation.workId, set: { mentorPick: pick } });
  if (pick) {
    // Memilih karya berarti mentor sudah memeriksanya.
    await markReviewed(workId, mentor.id);
    await track("work.mentor_picked", { workId, groupId: row.g.id }, mentor.id);
  }
}

export async function saveReportNote(mentor: User, enrollmentId: string, note: string) {
  const [row] = await db
    .select({ e: enrollments, g: groups })
    .from(enrollments)
    .innerJoin(groups, eq(groups.id, enrollments.groupId))
    .where(eq(enrollments.id, enrollmentId))
    .limit(1);
  if (!row || row.g.mentorId !== mentor.id) throw new CurationError(k.kurasi.errors.bukanKelompokmu);
  const gc = await ensureGroupCuration(row.g.id);
  if (gc.status !== "berjalan") throw new CurationError(k.kurasi.errors.terkunci);
  const text = note.trim().slice(0, 2000);
  await db
    .insert(reportNotes)
    .values({ enrollmentId, mentorId: mentor.id, note: text })
    .onConflictDoUpdate({ target: reportNotes.enrollmentId, set: { note: text, mentorId: mentor.id } });
}

export async function sendToPengampu(mentor: User, groupId: string) {
  const [g] = await db.select().from(groups).where(eq(groups.id, groupId)).limit(1);
  if (!g || g.mentorId !== mentor.id) throw new CurationError(k.kurasi.errors.bukanKelompokmu);
  const gc = await ensureGroupCuration(groupId);
  const members = await db.select({ id: enrollments.id }).from(enrollments).where(eq(enrollments.groupId, groupId));
  const notes = members.length
    ? await db
        .select()
        .from(reportNotes)
        .where(
          inArray(
            reportNotes.enrollmentId,
            members.map((m) => m.id),
          ),
        )
    : [];
  const check = canSendToPengampu(
    gc.status,
    members.map((m) => m.id),
    Object.fromEntries(notes.map((n) => [n.enrollmentId, n.note])),
  );
  if (!check.ok) {
    throw new CurationError(
      check.reason === "terkunci" ? k.kurasi.errors.terkunci : k.kurasi.errors.catatanWajib(check.missing.length),
    );
  }
  await db
    .update(groupCuration)
    .set({ status: "dikirim_mentor", sentAt: new Date() })
    .where(eq(groupCuration.groupId, groupId));
  // TODO(produser): mengirim ke pengampu dianggap mentor sudah memeriksa semua karya kelas di kelompoknya.
  const eIds = members.map((m) => m.id);
  if (eIds.length) {
    const ws = await db
      .select({ id: works.id })
      .from(works)
      .where(and(inArray(works.enrollmentId, eIds), eq(works.reviewStatus, "menunggu")));
    for (const w of ws) await markReviewed(w.id, mentor.id);
  }
}

export async function setClassification(
  viewer: User,
  enrollmentId: string,
  value: "simpatisan" | "kader" | "ahli" | null,
) {
  if (!can(viewer.role, "classification.edit")) throw new CurationError(k.kurasi.errors.tidakBoleh);
  if (viewer.role === "mentor") {
    const [row] = await db
      .select({ g: groups })
      .from(enrollments)
      .innerJoin(groups, eq(groups.id, enrollments.groupId))
      .where(eq(enrollments.id, enrollmentId))
      .limit(1);
    if (row?.g.mentorId !== viewer.id) throw new CurationError(k.kurasi.errors.bukanKelompokmu);
  }
  await db.update(enrollments).set({ classification: value }).where(eq(enrollments.id, enrollmentId));
}

// ── Pengampu ─────────────────────────────────────────

export async function pengampuView() {
  const cs = await db.select().from(classes).orderBy(asc(classes.cycleNo));
  const out = [];
  for (const c of cs) {
    const cc = await ensureClassCuration(c.id);
    const gs = await db
      .select({ g: groups, mentor: users.name, status: groupCuration.status })
      .from(groups)
      .innerJoin(users, eq(users.id, groups.mentorId))
      .leftJoin(groupCuration, eq(groupCuration.groupId, groups.id))
      .where(eq(groups.classId, c.id))
      .orderBy(asc(groups.name));
    const picks = await db
      .select({ w: works, cu: curation, author: users.name, groupId: enrollments.groupId })
      .from(curation)
      .innerJoin(works, eq(works.id, curation.workId))
      .innerJoin(enrollments, eq(enrollments.id, works.enrollmentId))
      .innerJoin(users, eq(users.id, works.userId))
      .innerJoin(groupCuration, eq(groupCuration.groupId, enrollments.groupId))
      .where(
        and(eq(enrollments.classId, c.id), eq(curation.mentorPick, true), eq(groupCuration.status, "dikirim_mentor")),
      )
      .orderBy(desc(works.submittedAt));
    out.push({
      cls: c,
      decided: cc.status === "ditetapkan",
      decidedAt: cc.decidedAt,
      groups: gs.map((x) => ({ ...x.g, mentorName: x.mentor, status: x.status ?? "berjalan" })),
      picks: picks.map((p) => ({
        id: p.w.id,
        title: p.w.title,
        excerpt: p.w.body.slice(0, 220),
        author: p.author,
        groupName: gs.find((g) => g.g.id === p.groupId)?.g.name ?? "",
        pengampuPick: p.cu.pengampuPick,
      })),
    });
  }
  return out;
}

async function classOfWork(workId: string) {
  const [row] = await db
    .select({ classId: enrollments.classId })
    .from(works)
    .innerJoin(enrollments, eq(enrollments.id, works.enrollmentId))
    .where(eq(works.id, workId))
    .limit(1);
  return row?.classId ?? null;
}

export async function setPengampuPick(pengampu: User, workId: string, pick: boolean) {
  const classId = await classOfWork(workId);
  if (!classId) throw new CurationError(k.kurasi.errors.karyaTidakAda);
  const cc = await ensureClassCuration(classId);
  const [cu] = await db.select().from(curation).where(eq(curation.workId, workId)).limit(1);
  if (!cu?.mentorPick) throw new CurationError(k.kurasi.errors.bukanPilihanMentor);
  const [{ n }] = (await db
    .select({ n: count() })
    .from(curation)
    .innerJoin(works, eq(works.id, curation.workId))
    .innerJoin(enrollments, eq(enrollments.id, works.enrollmentId))
    .where(and(eq(enrollments.classId, classId), eq(curation.pengampuPick, true)))) as [{ n: number }];
  const err = canPengampuPick(cc.status === "ditetapkan", n, pick);
  if (err === "terkunci") throw new CurationError(k.kurasi.errors.terkunci);
  if (err === "batas") throw new CurationError(k.kurasi.errors.batasPengampu);
  await db.update(curation).set({ pengampuPick: pick }).where(eq(curation.workId, workId));
  if (pick) await track("work.pengampu_picked", { workId, classId }, pengampu.id);
}

/** Tetapkan → rapor semua petani di kelas terbit + notifikasi (SPEC §6.4 butir 4). */
export async function decideClass(pengampu: User, classId: string) {
  const cc = await ensureClassCuration(classId);
  if (cc.status === "ditetapkan") throw new CurationError(k.kurasi.errors.terkunci);
  const gs = await db
    .select({ id: groups.id, status: groupCuration.status })
    .from(groups)
    .leftJoin(groupCuration, eq(groupCuration.groupId, groups.id))
    .where(eq(groups.classId, classId));
  // TODO(produser): apakah pengampu boleh menetapkan sebelum semua mentor mengirim? Untuk sekarang wajib semua.
  const pending = gs.filter((g) => g.status !== "dikirim_mentor").length;
  if (pending > 0) throw new CurationError(k.kurasi.errors.mentorBelumKirim(pending));
  await db
    .update(classCuration)
    .set({ status: "ditetapkan", decidedAt: new Date() })
    .where(eq(classCuration.classId, classId));
  // Award otomatis: emas = pilihan pengampu, perak = pilihan mentor lainnya (SPEC §6.4 butir 7).
  const picks = await db
    .select({ workId: curation.workId, m: curation.mentorPick, p: curation.pengampuPick })
    .from(curation)
    .innerJoin(works, eq(works.id, curation.workId))
    .innerJoin(enrollments, eq(enrollments.id, works.enrollmentId))
    .where(and(eq(enrollments.classId, classId), eq(works.source, "kelas")));
  for (const x of picks) {
    const award = awardFor(x.m, x.p);
    if (award !== "none") await db.update(works).set({ award }).where(eq(works.id, x.workId));
  }
  const [c] = await db.select().from(classes).where(eq(classes.id, classId)).limit(1);
  const members = await db
    .select({ id: enrollments.id, userId: enrollments.userId })
    .from(enrollments)
    .where(eq(enrollments.classId, classId));
  for (const m of members) await track("report.published", { classId, enrollmentId: m.id }, m.userId);
  await notifyMany(
    members.map((m) => m.userId),
    { ...k.notif.raporTerbit(c?.title ?? ""), url: `/rapor/${c?.slug}` },
  );
  return members.length;
}

// ── Host: publikasi etalase ──────────────────────────

export async function curatedForHost() {
  return db
    .select({
      w: { id: works.id, title: works.title, submittedAt: works.submittedAt },
      author: users.name,
      cu: curation,
      pub: publications,
      cls: classes.title,
    })
    .from(works)
    .innerJoin(users, eq(users.id, works.userId))
    .innerJoin(enrollments, eq(enrollments.id, works.enrollmentId))
    .innerJoin(classes, eq(classes.id, enrollments.classId))
    .leftJoin(curation, eq(curation.workId, works.id))
    .leftJoin(publications, eq(publications.workId, works.id))
    .orderBy(desc(curation.pengampuPick), desc(curation.mentorPick), desc(works.submittedAt));
}

export async function publishWork(host: User, workId: string) {
  await db
    .insert(publications)
    .values({ workId, publishedBy: host.id })
    .onConflictDoUpdate({
      target: publications.workId,
      set: { withdrawnAt: null, publishedAt: new Date(), publishedBy: host.id },
    });
  await track("work.published", { workId }, host.id);
}

export async function withdrawWork(host: User, workId: string) {
  await db.update(publications).set({ withdrawnAt: new Date() }).where(eq(publications.workId, workId));
  await track("work.withdrawn", { workId }, host.id);
}

export async function etalase() {
  return db
    .select({
      id: works.id,
      title: works.title,
      body: works.body,
      author: users.name,
      username: users.username,
      cls: classes.title,
      publishedAt: publications.publishedAt,
      pengampuPick: curation.pengampuPick,
    })
    .from(publications)
    .innerJoin(works, eq(works.id, publications.workId))
    .innerJoin(users, eq(users.id, works.userId))
    .innerJoin(enrollments, eq(enrollments.id, works.enrollmentId))
    .innerJoin(classes, eq(classes.id, enrollments.classId))
    .leftJoin(curation, eq(curation.workId, works.id))
    .where(isNull(publications.withdrawnAt))
    .orderBy(desc(publications.publishedAt));
}

// ── Rapor ────────────────────────────────────────────

export async function reportFor(userId: string, classSlug: string) {
  const [row] = await db
    .select({ e: enrollments, c: classes })
    .from(enrollments)
    .innerJoin(classes, eq(classes.id, enrollments.classId))
    .where(and(eq(enrollments.userId, userId), eq(classes.slug, classSlug)))
    .limit(1);
  if (!row) return null;
  const { e, c } = row;
  const cc = await ensureClassCuration(c.id);
  const [note] = await db.select().from(reportNotes).where(eq(reportNotes.enrollmentId, e.id)).limit(1);
  const [mentor] = e.groupId
    ? await db
        .select({ name: users.name, groupName: groups.name })
        .from(groups)
        .innerJoin(users, eq(users.id, groups.mentorId))
        .where(eq(groups.id, e.groupId))
        .limit(1)
    : [];
  const ws = await db
    .select({ w: works, cu: curation, pub: publications })
    .from(works)
    .leftJoin(curation, eq(curation.workId, works.id))
    .leftJoin(publications, eq(publications.workId, works.id))
    .where(eq(works.enrollmentId, e.id))
    .orderBy(asc(works.submittedAt));
  const acts = await db
    .select({ type: classActivity.type, n: count() })
    .from(classActivity)
    .where(eq(classActivity.enrollmentId, e.id))
    .groupBy(classActivity.type);
  const kebunRows = await db
    .select({ award: works.award, jenis: works.seedTypeId })
    .from(works)
    .where(and(eq(works.userId, userId), isNotNull(works.plotIndex)));
  const actCount = (t: string) => acts.find((a) => a.type === t)?.n ?? 0;
  return {
    enrollment: e,
    cls: c,
    published: cc.status === "ditetapkan",
    decidedAt: cc.decidedAt,
    note: note?.note ?? null,
    mentor: mentor ?? null,
    works: ws.map((x) => ({
      id: x.w.id,
      title: x.w.title,
      mentorPick: !!x.cu?.mentorPick,
      pengampuPick: !!x.cu?.pengampuPick,
      award: x.w.award,
      reviewStatus: x.w.reviewStatus,
      published: !!x.pub && !x.pub.withdrawnAt,
    })),
    activity: {
      video: actCount("video.progress"),
      live: actCount("live.attended"),
      ide: actCount("idea.submitted"),
      karya: actCount("work.submitted"),
    },
    garden: {
      pohon: kebunRows.length,
      jenis: new Set(kebunRows.map((r) => r.jenis)).size,
      emas: kebunRows.filter((r) => r.award === "emas").length,
      perak: kebunRows.filter((r) => r.award === "perak").length,
    },
  };
}
