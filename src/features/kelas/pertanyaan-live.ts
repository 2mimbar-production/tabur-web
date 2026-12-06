import "server-only";
import { and, count, eq, inArray, ne } from "drizzle-orm";
import { db } from "@/db";
import { classes, enrollments, groups, liveQuestionVotes, liveQuestions, users, type User } from "@/db/schema";
import { k } from "@/content/kamus";
import {
  FASE_PERTANYAAN_LIVE,
  MAKS_PERTANYAAN_LIVE_PER_PESERTA,
  PANJANG_PERTANYAAN_LIVE,
  faseTerbuka,
} from "@/config/fase";
import { track } from "@/lib/analytics";
import { notify } from "@/features/notifikasi/notify";

/**
 * Ruang Pertanyaan Live (keputusan #109). Satu ruang per kelas, terpisah dari forum umum.
 * Peserta bertanya dan memberi +1 selama Fase 3 · Sesi live sampai ruang ditutup (live dimulai).
 * Mentor kelas dan host menutup/membuka ruang dan menyembunyikan pertanyaan yang tidak pantas;
 * host dan pengampu menandai pertanyaan yang sudah dibahas.
 * TODO(produser): nama penanya tampil untuk semua peserta; buat anonim bila diminta.
 */

export class PertanyaanError extends Error {}

const e = k.pertanyaanLive.errors;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type PeranRuang = "peserta" | "mentor" | "pengampu" | "staf";
type Kelas = typeof classes.$inferSelect;

/** Peran pengguna di ruang pertanyaan kelas ini (dicek di server), atau null bila tidak berhak. */
export async function peranRuang(user: User, classId: string): Promise<PeranRuang | null> {
  if (user.role === "host" || user.role === "owner") return "staf";
  if (user.role === "pengampu") return "pengampu";
  if (user.role === "mentor") {
    const [g] = await db
      .select({ id: groups.id })
      .from(groups)
      .where(and(eq(groups.classId, classId), eq(groups.mentorId, user.id)))
      .limit(1);
    return g ? "mentor" : null;
  }
  const [en] = await db
    .select({ id: enrollments.id })
    .from(enrollments)
    .where(and(eq(enrollments.classId, classId), eq(enrollments.userId, user.id), eq(enrollments.status, "terbuka")))
    .limit(1);
  return en ? "peserta" : null;
}

const bolehMenutup = (p: PeranRuang) => p === "staf" || p === "mentor";
const bolehMenyembunyikan = (p: PeranRuang) => p === "staf" || p === "mentor";
const bolehMenandai = (p: PeranRuang) => p === "staf" || p === "pengampu";

/** Ruang menerima pertanyaan dan +1: fasenya Sesi live dan belum ditutup. */
export const ruangBuka = (c: Pick<Kelas, "phase" | "liveQuestionsClosedAt">) =>
  FASE_PERTANYAAN_LIVE.includes(c.phase) && !c.liveQuestionsClosedAt;

async function kelas(classId: string) {
  if (!UUID.test(classId)) throw new PertanyaanError(e.tidakBoleh);
  const [c] = await db.select().from(classes).where(eq(classes.id, classId)).limit(1);
  if (!c) throw new PertanyaanError(e.tidakBoleh);
  return c;
}

async function konteks(user: User, classId: string) {
  const c = await kelas(classId);
  const peran = await peranRuang(user, c.id);
  if (!peran) throw new PertanyaanError(e.tidakBoleh);
  return { c, peran };
}

async function pertanyaan(id: string) {
  if (!UUID.test(id)) throw new PertanyaanError(e.tidakAda);
  const [q] = await db.select().from(liveQuestions).where(eq(liveQuestions.id, id)).limit(1);
  if (!q) throw new PertanyaanError(e.tidakAda);
  return q;
}

/** Data laman ruang pertanyaan. Peserta hanya melihatnya sejak Fase Sesi live dibuka. */
export async function ruangPertanyaan(user: User, classId: string) {
  const { c, peran } = await konteks(user, classId);
  const terlihat = peran !== "peserta" || faseTerbuka(c.phase, "live");
  const moderator = bolehMenyembunyikan(peran);
  const rows = terlihat
    ? await db
        .select({ q: liveQuestions, nama: users.name })
        .from(liveQuestions)
        .innerJoin(users, eq(users.id, liveQuestions.userId))
        .where(and(eq(liveQuestions.classId, c.id), moderator ? undefined : ne(liveQuestions.status, "disembunyikan")))
    : [];
  const ids = rows.map((r) => r.q.id);
  const [jumlah, milikku] = ids.length
    ? await Promise.all([
        db
          .select({ id: liveQuestionVotes.questionId, n: count() })
          .from(liveQuestionVotes)
          .where(inArray(liveQuestionVotes.questionId, ids))
          .groupBy(liveQuestionVotes.questionId),
        db
          .select({ id: liveQuestionVotes.questionId })
          .from(liveQuestionVotes)
          .where(and(inArray(liveQuestionVotes.questionId, ids), eq(liveQuestionVotes.userId, user.id))),
      ])
    : [[], []];
  const suara = new Map(jumlah.map((j) => [j.id, j.n]));
  const ikut = new Set(milikku.map((m) => m.id));
  const daftar = rows
    .map((r) => ({
      id: r.q.id,
      body: r.q.body,
      status: r.q.status,
      nama: r.nama,
      milikku: r.q.userId === user.id,
      ikut: ikut.has(r.q.id),
      suara: suara.get(r.q.id) ?? 0,
      createdAt: r.q.createdAt,
      handledAt: r.q.handledAt,
    }))
    // +1 terbanyak dulu; bila sama, yang lebih dulu bertanya.
    .sort((a, b) => b.suara - a.suara || a.createdAt.getTime() - b.createdAt.getTime());
  const buka = ruangBuka(c);
  const aktifKu = daftar.filter((q) => q.milikku && q.status === "aktif").length;
  return {
    kelas: c,
    peran,
    terlihat,
    buka,
    lewat: faseTerbuka(c.phase, "ide"),
    aktif: daftar.filter((q) => q.status === "aktif"),
    dibahas: daftar.filter((q) => q.status === "dibahas"),
    disembunyikan: daftar.filter((q) => q.status === "disembunyikan"),
    bolehBertanya: peran === "peserta" && buka && aktifKu < MAKS_PERTANYAAN_LIVE_PER_PESERTA,
    sisaKuota: MAKS_PERTANYAAN_LIVE_PER_PESERTA - aktifKu,
    bolehIkut: peran === "peserta" && buka,
    bolehMenutup: bolehMenutup(peran) && FASE_PERTANYAAN_LIVE.includes(c.phase),
    bolehMenyembunyikan: moderator,
    bolehMenandai: bolehMenandai(peran),
  };
}

/** Peserta mengirim pertanyaan. */
export async function kirimPertanyaan(user: User, classId: string, isi: string) {
  const { c, peran } = await konteks(user, classId);
  if (peran !== "peserta") throw new PertanyaanError(e.tidakBoleh);
  if (!ruangBuka(c)) throw new PertanyaanError(e.tutup);
  const body = isi.trim();
  if (!body) throw new PertanyaanError(e.kosong);
  if (body.length > PANJANG_PERTANYAAN_LIVE) throw new PertanyaanError(e.panjang(PANJANG_PERTANYAAN_LIVE));
  return db.transaction(async (tx) => {
    // Kunci baris kelas supaya kuota tidak terlewati oleh kiriman bersamaan.
    await tx.select({ id: classes.id }).from(classes).where(eq(classes.id, c.id)).for("update");
    const [{ n } = { n: 0 }] = await tx
      .select({ n: count() })
      .from(liveQuestions)
      .where(
        and(eq(liveQuestions.classId, c.id), eq(liveQuestions.userId, user.id), eq(liveQuestions.status, "aktif")),
      );
    if (n >= MAKS_PERTANYAAN_LIVE_PER_PESERTA) throw new PertanyaanError(e.kuota(MAKS_PERTANYAAN_LIVE_PER_PESERTA));
    const [q] = await tx.insert(liveQuestions).values({ classId: c.id, userId: user.id, body }).returning();
    await track("live_question.asked", { classId: c.id, questionId: q!.id }, user.id, tx);
    return q!;
  });
}

/** +1 "Saya juga ingin bertanya" (toggle). Idempoten berkat indeks unik. */
export async function ikutBertanya(user: User, questionId: string, ikut: boolean) {
  const q = await pertanyaan(questionId);
  const { c, peran } = await konteks(user, q.classId);
  if (peran !== "peserta") throw new PertanyaanError(e.tidakBoleh);
  if (!ruangBuka(c)) throw new PertanyaanError(e.tutup);
  if (q.status !== "aktif") throw new PertanyaanError(e.sudahDitangani);
  if (q.userId === user.id) throw new PertanyaanError(e.milikSendiri);
  if (ikut) {
    const r = await db
      .insert(liveQuestionVotes)
      .values({ questionId: q.id, userId: user.id })
      .onConflictDoNothing()
      .returning();
    if (r.length) await track("live_question.voted", { classId: c.id, questionId: q.id }, user.id);
  } else {
    await db
      .delete(liveQuestionVotes)
      .where(and(eq(liveQuestionVotes.questionId, q.id), eq(liveQuestionVotes.userId, user.id)));
  }
}

/** Peserta menarik pertanyaannya sendiri selama ruang masih buka. */
export async function tarikPertanyaan(user: User, questionId: string) {
  const q = await pertanyaan(questionId);
  const { c } = await konteks(user, q.classId);
  if (q.userId !== user.id) throw new PertanyaanError(e.tidakBoleh);
  if (!ruangBuka(c)) throw new PertanyaanError(e.tutup);
  if (q.status !== "aktif") throw new PertanyaanError(e.sudahDitangani);
  await db.delete(liveQuestions).where(eq(liveQuestions.id, q.id));
}

/** Tandai dibahas / sembunyikan / kembalikan ke aktif. */
export async function ubahStatusPertanyaan(
  user: User,
  questionId: string,
  status: "aktif" | "dibahas" | "disembunyikan",
) {
  const q = await pertanyaan(questionId);
  const { c, peran } = await konteks(user, q.classId);
  const boleh = status === "dibahas" || q.status === "dibahas" ? bolehMenandai(peran) : bolehMenyembunyikan(peran);
  if (!boleh) throw new PertanyaanError(e.tidakBoleh);
  if (q.status === status) return;
  await db
    .update(liveQuestions)
    .set({ status, handledBy: status === "aktif" ? null : user.id, handledAt: status === "aktif" ? null : new Date() })
    .where(eq(liveQuestions.id, q.id));
  if (status === "dibahas") {
    await track("live_question.discussed", { classId: c.id, questionId: q.id }, user.id);
    await notify(q.userId, { ...k.notif.pertanyaanDibahas(c.title, q.body), url: `/kelas/${c.slug}/pertanyaan` });
  }
}

/** Tutup ruang saat live dimulai, atau buka lagi. Hanya selama Fase Sesi live. */
export async function aturRuang(user: User, classId: string, tutup: boolean) {
  const { c, peran } = await konteks(user, classId);
  if (!bolehMenutup(peran)) throw new PertanyaanError(e.tidakBoleh);
  if (!FASE_PERTANYAAN_LIVE.includes(c.phase)) throw new PertanyaanError(e.tutup);
  if (!!c.liveQuestionsClosedAt === tutup) return;
  await db
    .update(classes)
    .set({ liveQuestionsClosedAt: tutup ? new Date() : null })
    .where(eq(classes.id, c.id));
  await track(tutup ? "live_question.closed" : "live_question.reopened", { classId: c.id }, user.id);
}

/** Ringkasan untuk panel host dan ruang kelas peserta. */
export async function ringkasanPertanyaan(classId: string) {
  const rows = await db
    .select({ status: liveQuestions.status, n: count() })
    .from(liveQuestions)
    .where(eq(liveQuestions.classId, classId))
    .groupBy(liveQuestions.status);
  const n = (s: string) => rows.find((r) => r.status === s)?.n ?? 0;
  return { aktif: n("aktif"), dibahas: n("dibahas") };
}

/** Kelas yang sedang di Fase Sesi live dan relevan bagi mentor/pengampu, untuk ajakan di dashboard. */
export async function kelasLiveUntuk(user: User) {
  const live = await db
    .select({ id: classes.id, slug: classes.slug, title: classes.title })
    .from(classes)
    .where(inArray(classes.phase, [...FASE_PERTANYAAN_LIVE]));
  const out: { slug: string; title: string; aktif: number }[] = [];
  for (const c of live) {
    if (!(await peranRuang(user, c.id))) continue;
    out.push({ slug: c.slug, title: c.title, aktif: (await ringkasanPertanyaan(c.id)).aktif });
  }
  return out;
}
