import "server-only";
import { and, asc, count, desc, eq, inArray, isNull } from "drizzle-orm";
import { db, type Tx } from "@/db";
import {
  classActivity,
  messages,
  channels,
  classPhaseLog,
  classes,
  enrollments,
  groups,
  users,
  works,
  type ClassPhase,
  type User,
} from "@/db/schema";
import { k } from "@/content/kamus";
import { PATOKAN_PEKAN_KELAS, TARGET_HARI_FASE, faseBerikut, faseSebelum } from "@/config/fase";
import { program } from "@/config/program";
import { khVideoIds } from "./kh-demo-progress";
import { track } from "@/lib/analytics";
import { postMessage } from "@/features/chat/service";

export class FaseError extends Error {}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HARI = 86_400_000;

/** Nama tampilan fase, mis. "Fase 4a · Merangkai ide". */
export const namaFase = (f: ClassPhase) => k.fase.label(k.fase.nomor[f], k.fase.nama[f]);

/** Hari ke berapa fase berjalan (mulai 1) dan apakah sudah melewati target. */
export function hariFase(c: { phase: ClassPhase; phaseStartedAt: Date }, now = Date.now()) {
  const hari = Math.max(1, Math.floor((now - c.phaseStartedAt.getTime()) / HARI) + 1);
  const target = TARGET_HARI_FASE[c.phase];
  return { hari, target, lewat: target !== null && hari > target };
}

export type CekFase = { teks: string; ok: boolean; wajib: boolean };

/** Daftar periksa sebelum host melanjutkan kelas ke fase `ke`. */
export async function daftarPeriksa(classId: string, ke: ClassPhase | null): Promise<CekFase[]> {
  const c = k.fase.host.cek;
  const out: CekFase[] = [];
  if (ke === "perkenalan") {
    const [[g], [b]] = await Promise.all([
      db.select({ n: count() }).from(groups).where(eq(groups.classId, classId)),
      db
        .select({ n: count() })
        .from(enrollments)
        .where(and(eq(enrollments.classId, classId), isNull(enrollments.groupId))),
    ]);
    out.push({ teks: c.adaKelompok, ok: (g?.n ?? 0) > 0, wajib: true });
    out.push({ teks: c.semuaBerkelompok(b?.n ?? 0), ok: (b?.n ?? 0) === 0, wajib: true });
  }
  if (ke === "kurasi") {
    const peserta = await db
      .select({ id: enrollments.id })
      .from(enrollments)
      .where(and(eq(enrollments.classId, classId), eq(enrollments.status, "terbuka")));
    const ids = peserta.map((p) => p.id);
    const ws = ids.length
      ? await db
          .select({ e: works.enrollmentId, r: works.reviewStatus })
          .from(works)
          .where(and(inArray(works.enrollmentId, ids), eq(works.source, "kelas")))
      : [];
    const pengirim = new Set(ws.map((w) => w.e));
    out.push({ teks: c.karyaTerkirim(pengirim.size, ids.length), ok: pengirim.size === ids.length, wajib: false });
    const belum = ws.filter((w) => w.r === "menunggu").length;
    out.push({ teks: c.karyaDiperiksa(belum), ok: belum === 0, wajib: false });
  }
  return out;
}

/**
 * Berapa peserta yang sudah menyelesaikan tugas fase `fase`, total dan per kelompok (keputusan #108).
 * Dasar host memutuskan lanjut atau menahan fase. Null untuk fase tanpa tugas peserta.
 */
export async function penyelesaianFase(classId: string, fase: ClassPhase) {
  if (fase === "persiapan" || fase === "panen") return null;
  const peserta = await db
    .select({ id: enrollments.id, userId: enrollments.userId, groupId: enrollments.groupId })
    .from(enrollments)
    .where(and(eq(enrollments.classId, classId), eq(enrollments.status, "terbuka")));
  const ids = peserta.map((p) => p.id);
  const selesai = new Set<string>(); // enrollment id
  if (ids.length) {
    if (fase === "perkenalan") {
      const rows = await db
        .selectDistinct({ userId: messages.userId })
        .from(messages)
        .innerJoin(channels, eq(channels.id, messages.channelId))
        .where(and(eq(channels.classId, classId), eq(channels.kind, "forum"), isNull(messages.deletedAt)));
      const users = new Set(rows.map((r) => r.userId));
      for (const p of peserta) if (users.has(p.userId)) selesai.add(p.id);
    } else if (fase === "menulis" || fase === "kurasi") {
      const ws = await db
        .select({ e: works.enrollmentId, r: works.reviewStatus })
        .from(works)
        .where(and(inArray(works.enrollmentId, ids), eq(works.source, "kelas")));
      for (const p of peserta) {
        const milik = ws.filter((w) => w.e === p.id);
        if (milik.length && (fase === "menulis" || milik.every((w) => w.r === "diperiksa"))) selesai.add(p.id);
      }
    } else {
      const jenis = { materi: "video.progress", live: "live.attended", ide: "idea.submitted" } as const;
      const akt = await db
        .select({ e: classActivity.enrollmentId, data: classActivity.data })
        .from(classActivity)
        .where(and(inArray(classActivity.enrollmentId, ids), eq(classActivity.type, jenis[fase])));
      if (fase === "materi") {
        const video = khVideoIds();
        const persen = new Map<string, Map<string, number>>();
        for (const a of akt) {
          const d = a.data as { videoId?: string; percent?: number };
          if (!d.videoId) continue;
          const m = persen.get(a.e) ?? new Map<string, number>();
          m.set(d.videoId, Math.max(m.get(d.videoId) ?? 0, Number(d.percent ?? 0)));
          persen.set(a.e, m);
        }
        for (const p of peserta) {
          const m = persen.get(p.id);
          if (m && video.every((v) => (m.get(v) ?? 0) >= program.khVideoSelesaiPersen)) selesai.add(p.id);
        }
      } else for (const a of akt) selesai.add(a.e);
    }
  }
  const gs = await db
    .select({ id: groups.id, name: groups.name, mentor: users.name })
    .from(groups)
    .innerJoin(users, eq(users.id, groups.mentorId))
    .where(eq(groups.classId, classId))
    .orderBy(asc(groups.name));
  const baris = [...gs, { id: null, name: k.fase.host.tanpaKelompok, mentor: "" }]
    .map((g) => {
      const anggota = peserta.filter((p) => p.groupId === g.id);
      return { ...g, total: anggota.length, selesai: anggota.filter((p) => selesai.has(p.id)).length };
    })
    .filter((g) => g.id !== null || g.total > 0);
  const n = peserta.filter((p) => selesai.has(p.id)).length;
  return { total: peserta.length, selesai: n, persen: persen(n, peserta.length), kelompok: baris };
}

export const persen = (n: number, total: number) => (total ? Math.round((n / total) * 100) : 0);

/** Pekan ke berapa kelas berjalan sejak Perkenalan pertama kali dibuka (patokan 8 pekan). */
export async function pekanKelas(classId: string, now = Date.now()) {
  const [mulai] = await db
    .select({ at: classPhaseLog.createdAt })
    .from(classPhaseLog)
    .where(and(eq(classPhaseLog.classId, classId), eq(classPhaseLog.to, "perkenalan")))
    .orderBy(asc(classPhaseLog.createdAt))
    .limit(1);
  if (!mulai) return null;
  return { pekan: Math.floor((now - mulai.at.getTime()) / (7 * HARI)) + 1, patokan: PATOKAN_PEKAN_KELAS };
}

/** Data panel Fase kelas untuk host. */
export async function panelFase(classId: string) {
  if (!UUID.test(classId)) return null;
  const [c] = await db.select().from(classes).where(eq(classes.id, classId)).limit(1);
  if (!c) return null;
  const ke = faseBerikut(c.phase);
  const [cek, riwayat, penyelesaian, pekan] = await Promise.all([
    daftarPeriksa(c.id, ke),
    db
      .select({
        id: classPhaseLog.id,
        at: classPhaseLog.createdAt,
        from: classPhaseLog.from,
        to: classPhaseLog.to,
        backward: classPhaseLog.backward,
        oleh: users.name,
      })
      .from(classPhaseLog)
      .leftJoin(users, eq(users.id, classPhaseLog.actorId))
      .where(eq(classPhaseLog.classId, c.id))
      .orderBy(desc(classPhaseLog.createdAt))
      .limit(50),
    penyelesaianFase(c.id, c.phase),
    pekanKelas(c.id),
  ]);
  return { kelas: c, ke, sebelum: faseSebelum(c.phase), cek, riwayat, penyelesaian, pekan, ...hariFase(c) };
}

/** Ubah fase di dalam transaksi + catat riwayat. Dipakai host (lanjut/mundur) dan pengampu (panen). */
export async function gantiFase(tx: Tx, classId: string, from: ClassPhase, to: ClassPhase, actorId: string | null) {
  const backward = faseSebelum(from) === to;
  await tx.update(classes).set({ phase: to, phaseStartedAt: new Date() }).where(eq(classes.id, classId));
  await tx.insert(classPhaseLog).values({ classId, from, to, backward, actorId });
  await track("class.phase_changed", { classId, from, to, backward }, actorId, tx);
}

/** Host melanjutkan kelas ke fase berikutnya. Panen tidak lewat sini (otomatis saat pengampu menetapkan). */
export async function lanjutFase(host: User, classId: string) {
  if (!UUID.test(classId)) throw new FaseError(k.fase.errors.tidakAda);
  const hasil = await db.transaction(async (tx) => {
    const [c] = await tx.select().from(classes).where(eq(classes.id, classId)).for("update").limit(1);
    if (!c) throw new FaseError(k.fase.errors.tidakAda);
    const ke = faseBerikut(c.phase);
    if (!ke) throw new FaseError(k.fase.errors.sudahAkhir);
    if (ke === "panen") throw new FaseError(k.fase.errors.panenLewatPengampu);
    const cek = await daftarPeriksa(c.id, ke);
    if (cek.some((x) => x.wajib && !x.ok)) throw new FaseError(k.fase.errors.belumSiap);
    await gantiFase(tx, c.id, c.phase, ke, host.id);
    return { c, ke };
  });
  // Pengumuman otomatis ke forum kelas (keputusan #88/#104); penulisnya host yang melanjutkan.
  await umumkanFase(host, hasil.c, hasil.ke);
  return hasil.ke;
}

export async function umumkanFase(actor: User, c: { id: string; title: string }, ke: ClassPhase) {
  const [forum] = await db
    .select({ id: channels.id })
    .from(channels)
    .where(and(eq(channels.classId, c.id), eq(channels.kind, "forum")))
    .orderBy(asc(channels.createdAt))
    .limit(1);
  if (!forum) return;
  await postMessage(actor, forum.id, k.fase.pengumuman[ke](c.title), null, { pengumuman: true });
}

/** Host mundur satu fase bila salah menekan. Tanpa pengumuman. Panen tidak bisa dimundurkan. */
export async function mundurFase(host: User, classId: string) {
  if (!UUID.test(classId)) throw new FaseError(k.fase.errors.tidakAda);
  return db.transaction(async (tx) => {
    const [c] = await tx.select().from(classes).where(eq(classes.id, classId)).for("update").limit(1);
    if (!c) throw new FaseError(k.fase.errors.tidakAda);
    if (c.phase === "panen") throw new FaseError(k.fase.errors.panenTidakMundur);
    const ke = faseSebelum(c.phase);
    if (!ke) throw new FaseError(k.fase.errors.sudahAwal);
    await gantiFase(tx, c.id, c.phase, ke, host.id);
    return ke;
  });
}

/** Fase kelas sekarang (untuk penjaga aksi kelas). */
export async function faseKelas(classId: string): Promise<ClassPhase | null> {
  const [c] = await db.select({ phase: classes.phase }).from(classes).where(eq(classes.id, classId)).limit(1);
  return c?.phase ?? null;
}
