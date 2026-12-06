import "server-only";
import { tautkanBerkas } from "./berkas";
import { and, asc, count, desc, eq, inArray, isNotNull, isNull, ne, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db, type Tx } from "@/db";
import {
  classCuration,
  classes,
  enrollments,
  gardens,
  groups,
  methods,
  seedTypes,
  tasteRequests,
  users,
  works,
  type Garden,
  type SeedType,
  type User,
  type Work,
} from "@/db/schema";
import { kebun } from "@/config/kebun";
import { slugJenis } from "@/config/kebun-aset";
import { track } from "@/lib/analytics";
import { can } from "@/lib/auth/permissions";
import { notify } from "@/features/notifikasi/notify";
import { k } from "@/content/kamus";
import {
  canExpand,
  canWriteOutsideClass,
  expandedCols,
  firstFreePlot,
  isFull,
  shouldMoveToSharedQueue,
  shouldSendInactiveNotice,
  visibleToVisitor,
  workerAsleep,
} from "./rules";

export class GardenError extends Error {
  constructor(
    message: string,
    public code: "LAHAN_PENUH" | "TIDAK_BOLEH" | "TIDAK_ADA" | "INVALID" = "INVALID",
  ) {
    super(message);
  }
}

type Runner = typeof db | Tx;

// ── Kebun ────────────────────────────────────────────

/** Setiap pengguna punya kebun sejak akun dibuat; dibuat saat pertama dibutuhkan. */
export async function ensureGarden(userId: string, tx: Runner = db): Promise<Garden> {
  await tx
    .insert(gardens)
    .values({ userId, cols: kebun.lahanAwal.kolom, rows: kebun.lahanAwal.baris })
    .onConflictDoNothing({ target: gardens.userId });
  const [g] = await tx.select().from(gardens).where(eq(gardens.userId, userId)).limit(1);
  return g!;
}

export type TreeView = {
  id: string;
  title: string;
  ayatRef: string;
  methods: string[];
  source: "kelas" | "mandiri";
  reviewStatus: "menunggu" | "diperiksa";
  award: "none" | "perak" | "emas";
  plotIndex: number;
  submittedAt: string;
  type: {
    name: string;
    /** Kunci aset jenis: pohon-<slug>, buah-<slug> (src/config/kebun-aset.ts). */
    slug: string;
    bidang: string;
    shape: SeedType["shape"];
    leafColor: string;
    fruitColor: string;
    draf: boolean;
  };
};

export type GardenView = {
  owner: { id: string; name: string; username: string };
  isOwner: boolean;
  isPrivate: boolean;
  cols: number;
  rows: number;
  trees: TreeView[];
  /** Karya yang belum tertanam karena lahan penuh (hanya untuk pemilik). */
  pendingCount: number;
  counts: { pohon: number; jenis: number; emas: number; perak: number };
  full: boolean;
  canExpand: boolean;
  workerAsleep: boolean;
  everEnrolled: boolean;
  canWrite: boolean;
};

function typeOf(t: SeedType | null): TreeView["type"] {
  if (!t) return { ...kebun.jenisCadangan, slug: slugJenis(kebun.jenisCadangan.name), bidang: "-", draf: true };
  return {
    name: t.name,
    slug: slugJenis(t.name),
    bidang: t.bidang,
    shape: t.shape,
    leafColor: t.leafColor,
    fruitColor: t.fruitColor,
    draf: t.status === "draf",
  };
}

async function everEnrolled(userId: string) {
  const [e] = await db.select({ id: enrollments.id }).from(enrollments).where(eq(enrollments.userId, userId)).limit(1);
  return !!e;
}

/**
 * Data kebun untuk pemilik atau pengunjung. Pengunjung hanya melihat pohon yang
 * sudah diperiksa mentor, tanpa isi (SPEC §9.1 aturan 6).
 */
export async function getGardenView(ownerId: string, viewer: User | null): Promise<GardenView | null> {
  // Query yang tidak saling bergantung dijalankan bersamaan (lebih sedikit putaran ke DB).
  const [[owner], rows, enrolled] = await Promise.all([
    db.select().from(users).where(eq(users.id, ownerId)).limit(1),
    db
      .select({ w: works, t: seedTypes })
      .from(works)
      .leftJoin(seedTypes, eq(seedTypes.id, works.seedTypeId))
      .where(eq(works.userId, ownerId))
      .orderBy(asc(works.submittedAt)),
    everEnrolled(ownerId),
  ]);
  if (!owner) return null;
  const g = await ensureGarden(ownerId);
  const isOwner = viewer?.id === ownerId;
  const planted = rows.filter((r) => r.w.plotIndex !== null);
  const visible = isOwner ? planted : planted.filter((r) => visibleToVisitor(r.w.reviewStatus));
  const trees: TreeView[] = visible.map(({ w, t }) => ({
    id: w.id,
    title: w.title,
    ayatRef: w.ayatRef,
    methods: w.methods,
    source: w.source,
    reviewStatus: w.reviewStatus,
    award: w.award,
    plotIndex: w.plotIndex!,
    submittedAt: w.submittedAt.toISOString(),
    type: typeOf(t),
  }));
  const full = isFull(planted.length, g.cols, g.rows);
  return {
    owner: { id: owner.id, name: owner.name, username: owner.username },
    isOwner,
    isPrivate: g.isPrivate,
    cols: g.cols,
    rows: g.rows,
    trees,
    pendingCount: isOwner ? rows.length - planted.length : 0,
    counts: {
      pohon: trees.length,
      jenis: new Set(trees.map((t) => t.type.bidang)).size,
      emas: trees.filter((t) => t.award === "emas").length,
      perak: trees.filter((t) => t.award === "perak").length,
    },
    full,
    canExpand: isOwner && canExpand(planted.length, g.cols, g.rows),
    workerAsleep: workerAsleep(g.lastOwnerVisitAt, g.createdAt),
    everEnrolled: enrolled,
    canWrite: isOwner && canWriteOutsideClass(enrolled),
  };
}

/** Catat kunjungan. Pemilik: perbarui last_owner_visit_at (pekerja bangun). */
export async function recordVisit(ownerId: string, viewer: User | null) {
  if (viewer?.id === ownerId) {
    await db.update(gardens).set({ lastOwnerVisitAt: new Date() }).where(eq(gardens.userId, ownerId));
    await track("garden.owner_visited", {}, ownerId);
  } else if (viewer) {
    await track("garden.friend_visited", { ownerId }, viewer.id);
  }
}

// ── Menanam ──────────────────────────────────────────

async function occupiedPlots(userId: string, tx: Runner) {
  const rows = await tx
    .select({ p: works.plotIndex })
    .from(works)
    .where(and(eq(works.userId, userId), isNotNull(works.plotIndex)));
  return rows.map((r) => r.p!);
}

/** Tanam karya ke petak kosong pertama. Mengembalikan indeks petak, atau null bila lahan penuh. */
async function plantWork(userId: string, workId: string, tx: Tx) {
  const g = await ensureGarden(userId, tx);
  await tx.select({ id: gardens.id }).from(gardens).where(eq(gardens.id, g.id)).for("update");
  const plot = firstFreePlot(await occupiedPlots(userId, tx), g.cols, g.rows);
  if (plot === null) return null;
  await tx.update(works).set({ plotIndex: plot }).where(eq(works.id, workId));
  return plot;
}

export async function findSeedType(bidang: string, tx: Runner = db) {
  const [t] = await tx
    .select()
    .from(seedTypes)
    .where(sql`lower(${seedTypes.bidang}) = lower(${bidang.trim()})`)
    .limit(1);
  return t ?? null;
}

export async function listSeedTypes() {
  return db.select().from(seedTypes).orderBy(asc(seedTypes.bidang));
}

export async function listMethods() {
  return db.select().from(methods).orderBy(asc(methods.sortOrder), asc(methods.name));
}

/** Hanya cara tanam yang ada di tabel `methods`; kosong → cara tanam bawaan. */
export async function normalizeMethods(input: string[], tx: Runner = db) {
  const all = await tx.select({ name: methods.name }).from(methods);
  const known = new Set(all.map((m) => m.name));
  const picked = [...new Set(input.map((m) => m.trim()).filter((m) => known.has(m)))];
  return picked.length ? picked : [kebun.caraTanamBawaan];
}

export type NewWork = {
  userId: string;
  source: "kelas" | "mandiri";
  enrollmentId: string | null;
  externalId: string | null;
  title: string;
  body: string;
  ayatRef: string;
  bidang: string;
  methods: string[];
  submittedAt?: Date;
};

/**
 * Simpan karya dan tumbuhkan pohon (satu karya = satu pohon). Bila lahan penuh,
 * karya tetap disimpan tanpa petak dan pemilik diajak memperluas lahan.
 */
export async function createWorkAndTree(input: NewWork, tx: Tx) {
  const t = await findSeedType(input.bidang, tx);
  const m = await normalizeMethods(input.methods, tx);
  const now = input.submittedAt ?? new Date();
  const [w] = await tx
    .insert(works)
    .values({
      userId: input.userId,
      source: input.source,
      enrollmentId: input.enrollmentId,
      externalId: input.externalId,
      title: input.title.slice(0, 200),
      body: input.body,
      ayatRef: input.ayatRef.slice(0, 200),
      seedTypeId: t?.id ?? null,
      methods: m,
      submittedAt: now,
      ...(input.source === "mandiri" ? await initialAssignment(input.userId, tx) : {}),
    })
    .returning();
  const plot = await plantWork(input.userId, w!.id, tx);
  await tx.update(gardens).set({ lastWorkAt: now }).where(eq(gardens.userId, input.userId));
  await track("work.submitted", { source: input.source, workId: w!.id, jenis: t?.name ?? null }, input.userId, tx);
  if (plot !== null) {
    await track(
      "garden.tree_grown",
      { source: input.source, jenis: t?.name ?? null, plotIndex: plot },
      input.userId,
      tx,
    );
  } else {
    await notify(input.userId, { ...k.notif.lahanPenuh, url: "/kebun?perluas=1" }, tx);
  }
  return { work: w!, plot };
}

/** "Tulis karya" di kebun (di luar kelas). */
export async function writeOutsideClass(
  user: User,
  input: { title: string; body: string; ayatRef: string; bidang: string; methods: string[]; fileId?: string | null },
) {
  if (!canWriteOutsideClass(await everEnrolled(user.id)))
    throw new GardenError(k.kebun.errors.belumKelas, "TIDAK_BOLEH");
  const title = input.title.trim();
  if (!title) throw new GardenError(k.kebun.errors.judulWajib);
  if (!input.ayatRef.trim()) throw new GardenError(k.kebun.errors.ayatWajib);
  if (!(await findSeedType(input.bidang))) throw new GardenError(k.kebun.errors.bidang);
  const g = await ensureGarden(user.id);
  if (isFull((await occupiedPlots(user.id, db)).length, g.cols, g.rows)) {
    throw new GardenError(k.kebun.penuhJudul, "LAHAN_PENUH");
  }
  const { fileId, ...isi } = input;
  return db.transaction(async (tx) => {
    const r = await createWorkAndTree(
      { userId: user.id, source: "mandiri", enrollmentId: null, externalId: null, ...isi, title },
      tx,
    );
    await tautkanBerkas(tx, r.work.id, fileId, user.id);
    return r;
  });
}

/** Perluas lahan: hanya bila semua petak terisi. Karya yang menunggu petak langsung tertanam. */
export async function expandLand(user: User) {
  return db.transaction(async (tx) => {
    const g = await ensureGarden(user.id, tx);
    await tx.select({ id: gardens.id }).from(gardens).where(eq(gardens.id, g.id)).for("update");
    const planted = await occupiedPlots(user.id, tx);
    if (!canExpand(planted.length, g.cols, g.rows)) throw new GardenError(k.kebun.errors.belumPenuh);
    const cols = expandedCols(g.cols);
    await tx.update(gardens).set({ cols }).where(eq(gardens.id, g.id));
    await track("garden.expanded", { cols, rows: g.rows }, user.id, tx);
    const waiting = await tx
      .select({ id: works.id })
      .from(works)
      .where(and(eq(works.userId, user.id), isNull(works.plotIndex)))
      .orderBy(asc(works.submittedAt));
    const taken = [...planted];
    let grown = 0;
    for (const w of waiting) {
      const plot = firstFreePlot(taken, cols, g.rows);
      if (plot === null) break;
      await tx.update(works).set({ plotIndex: plot }).where(eq(works.id, w.id));
      taken.push(plot);
      grown++;
      await track("garden.tree_grown", { source: "tertunda", plotIndex: plot }, user.id, tx);
    }
    return { cols, grown };
  });
}

export async function setGardenPrivate(user: User, value: boolean) {
  await ensureGarden(user.id);
  await db.update(gardens).set({ isPrivate: value }).where(eq(gardens.userId, user.id));
}

// ── Pemeriksaan mentor ───────────────────────────────

/** Mentor dianggap aktif selama perannya masih mentor. */
async function isActiveMentor(userId: string | null, tx: Runner = db) {
  if (!userId) return false;
  const [u] = await tx.select({ role: users.role }).from(users).where(eq(users.id, userId)).limit(1);
  return u?.role === "mentor";
}

/** Mentor kelompok terakhir yang diikuti penulis. */
export async function lastGroupMentor(userId: string, tx: Runner = db) {
  const [r] = await tx
    .select({ mentorId: groups.mentorId })
    .from(enrollments)
    .innerJoin(groups, eq(groups.id, enrollments.groupId))
    .where(eq(enrollments.userId, userId))
    .orderBy(desc(enrollments.createdAt))
    .limit(1);
  return r?.mentorId ?? null;
}

/**
 * Penugasan awal karya mandiri (SPEC §6.4 butir 7): ke mentor kelompok terakhir;
 * bila mentor itu sudah tidak aktif, langsung ke antrean bersama.
 */
export async function initialAssignment(userId: string, tx: Runner = db) {
  const mentorId = await lastGroupMentor(userId, tx);
  const active = await isActiveMentor(mentorId, tx);
  return active
    ? { assignedMentorId: mentorId, assignedAt: new Date(), inSharedQueue: false }
    : { assignedMentorId: null, assignedAt: null, inSharedQueue: true };
}

/** Mentor yang berhak memeriksa: kelas → mentor kelompoknya; mandiri → mentor yang ditugasi (bukan di antrean bersama). */
export async function reviewerFor(
  work: Pick<Work, "userId" | "enrollmentId" | "source" | "assignedMentorId" | "inSharedQueue">,
) {
  if (work.source === "kelas" && work.enrollmentId) {
    const [r] = await db
      .select({ mentorId: groups.mentorId })
      .from(enrollments)
      .innerJoin(groups, eq(groups.id, enrollments.groupId))
      .where(eq(enrollments.id, work.enrollmentId))
      .limit(1);
    return r?.mentorId ?? null;
  }
  return work.inSharedQueue ? null : work.assignedMentorId;
}

export async function reviewWork(mentor: User, workId: string) {
  const [w] = await db.select().from(works).where(eq(works.id, workId)).limit(1);
  if (!w) throw new GardenError(k.kebun.errors.karyaTidakAda, "TIDAK_ADA");
  if ((await reviewerFor(w)) !== mentor.id) throw new GardenError(k.kurasi.errors.bukanKelompokmu, "TIDAK_BOLEH");
  if (w.reviewStatus === "diperiksa") return;
  await markReviewed(w.id, mentor.id);
  await track("work.reviewed", { workId, source: w.source }, mentor.id);
  await notify(w.userId, { ...k.notif.karyaDiperiksa(w.title), url: "/kebun" });
}

export async function markReviewed(workId: string, mentorId: string, tx: Runner = db) {
  await tx
    .update(works)
    .set({ reviewStatus: "diperiksa", reviewedBy: mentorId, reviewedAt: new Date(), inSharedQueue: false })
    .where(and(eq(works.id, workId), eq(works.reviewStatus, "menunggu")));
}

/** Pindahkan karya mandiri yang terlalu lama/mentornya tidak aktif ke antrean bersama. Dipanggil cron & saat dashboard dibuka. */
export async function refreshSharedQueue(now = new Date()) {
  const pending = await db
    .select({ w: works, role: users.role })
    .from(works)
    .leftJoin(users, eq(users.id, works.assignedMentorId))
    .where(and(eq(works.source, "mandiri"), eq(works.reviewStatus, "menunggu"), eq(works.inSharedQueue, false)));
  let moved = 0;
  for (const { w, role } of pending) {
    if (!shouldMoveToSharedQueue(w, role === "mentor", now)) continue;
    await db.update(works).set({ inSharedQueue: true }).where(eq(works.id, w.id));
    moved++;
  }
  return moved;
}

const queueSelect = { w: works, author: users.name, username: users.username, jenis: seedTypes.name };

/** Dua tab dashboard mentor: "Untukku" dan "Antrean bersama". */
export async function mentorReviewQueue(mentor: User) {
  await refreshSharedQueue();
  const base = and(eq(works.source, "mandiri"), eq(works.reviewStatus, "menunggu"));
  const [untukku, bersama] = await Promise.all([
    db
      .select(queueSelect)
      .from(works)
      .innerJoin(users, eq(users.id, works.userId))
      .leftJoin(seedTypes, eq(seedTypes.id, works.seedTypeId))
      .where(and(base, eq(works.inSharedQueue, false), eq(works.assignedMentorId, mentor.id)))
      .orderBy(asc(works.submittedAt)),
    db
      .select(queueSelect)
      .from(works)
      .innerJoin(users, eq(users.id, works.userId))
      .leftJoin(seedTypes, eq(seedTypes.id, works.seedTypeId))
      .where(and(base, eq(works.inSharedQueue, true)))
      .orderBy(asc(works.submittedAt)),
  ]);
  return { untukku, bersama };
}

/** "Ambil": mentor pertama yang menekan menjadi pemeriksanya. */
export async function takeFromSharedQueue(mentor: User, workId: string) {
  if (!(await isActiveMentor(mentor.id))) throw new GardenError(k.kurasi.errors.tidakBoleh, "TIDAK_BOLEH");
  const taken = await db
    .update(works)
    .set({ assignedMentorId: mentor.id, assignedAt: new Date(), inSharedQueue: false })
    .where(and(eq(works.id, workId), eq(works.inSharedQueue, true), eq(works.reviewStatus, "menunggu")))
    .returning({ id: works.id });
  if (taken.length === 0) throw new GardenError(k.kurasi.errors.sudahDiambil, "TIDAK_ADA");
  await track("work.taken", { workId }, mentor.id);
}

/** Host memindahkan karya mandiri ke mentor tertentu (atau ke antrean bersama) kapan saja. */
export async function hostAssignWork(host: User, workId: string, mentorId: string | null) {
  const [w] = await db.select().from(works).where(eq(works.id, workId)).limit(1);
  if (!w || w.source !== "mandiri" || w.reviewStatus !== "menunggu")
    throw new GardenError(k.kebun.errors.karyaTidakAda, "TIDAK_ADA");
  if (mentorId && !(await isActiveMentor(mentorId))) throw new GardenError(k.kurasi.errors.bukanMentor);
  await db
    .update(works)
    .set(
      mentorId ? { assignedMentorId: mentorId, assignedAt: new Date(), inSharedQueue: false } : { inSharedQueue: true },
    )
    .where(eq(works.id, workId));
  await track("work.reassigned", { workId, mentorId }, host.id);
}

/** Karya mandiri menunggu untuk dashboard host. */
export async function pendingMandiriWorks() {
  const mentor = alias(users, "mentor");
  return db
    .select({ w: works, author: users.name, mentorName: mentor.name, jenis: seedTypes.name })
    .from(works)
    .innerJoin(users, eq(users.id, works.userId))
    .leftJoin(mentor, eq(mentor.id, works.assignedMentorId))
    .leftJoin(seedTypes, eq(seedTypes.id, works.seedTypeId))
    .where(and(eq(works.source, "mandiri"), eq(works.reviewStatus, "menunggu")))
    .orderBy(asc(works.submittedAt));
}

export async function activeMentors() {
  return db
    .select({ id: users.id, name: users.name })
    .from(users)
    .where(eq(users.role, "mentor"))
    .orderBy(asc(users.name));
}

// ── Kebun teman & izin mencicipi ─────────────────────

export async function getUserByUsername(username: string) {
  const [u] = await db.select().from(users).where(eq(users.username, username)).limit(1);
  return u ?? null;
}

/** Daftar kebun yang bisa dikunjungi: tidak privat dan punya pohon yang sudah diperiksa. */
export async function friendGardens(viewer: User | null) {
  const rows = await db
    .select({ name: users.name, username: users.username, pohon: count(works.id) })
    .from(users)
    .innerJoin(works, and(eq(works.userId, users.id), eq(works.reviewStatus, "diperiksa"), isNotNull(works.plotIndex)))
    .leftJoin(gardens, eq(gardens.userId, users.id))
    .where(and(sql`coalesce(${gardens.isPrivate}, false) = false`, viewer ? ne(users.id, viewer.id) : sql`true`))
    .groupBy(users.id)
    .orderBy(desc(count(works.id)))
    .limit(50);
  return rows;
}

export async function myTasteStatuses(requesterId: string, workIds: string[]) {
  if (workIds.length === 0) return {} as Record<string, string>;
  const rows = await db
    .select()
    .from(tasteRequests)
    .where(and(eq(tasteRequests.requesterId, requesterId), inArray(tasteRequests.workId, workIds)));
  return Object.fromEntries(rows.map((r) => [r.workId, r.status])) as Record<string, string>;
}

export async function requestTaste(user: User, workId: string) {
  const [w] = await db.select().from(works).where(eq(works.id, workId)).limit(1);
  if (!w || !visibleToVisitor(w.reviewStatus)) throw new GardenError(k.kebun.errors.karyaTidakAda, "TIDAK_ADA");
  if (w.userId === user.id) throw new GardenError(k.kebun.errors.milikSendiri);
  const g = await ensureGarden(w.userId);
  if (g.isPrivate) throw new GardenError(k.kebun.errors.privat, "TIDAK_BOLEH");
  const [owner] = await db.select().from(users).where(eq(users.id, w.userId)).limit(1);
  const [r] = await db
    .insert(tasteRequests)
    .values({ workId, requesterId: user.id })
    .onConflictDoNothing({ target: [tasteRequests.workId, tasteRequests.requesterId] })
    .returning();
  if (r && owner) {
    await track("garden.taste_requested", { workId }, user.id);
    await notify(owner.id, { ...k.notif.mintaCicip(user.name, w.title), url: "/kebun?izin=1" });
  }
}

export async function incomingTasteRequests(ownerId: string) {
  return db
    .select({
      r: tasteRequests,
      w: { id: works.id, title: works.title },
      u: { name: users.name, username: users.username },
    })
    .from(tasteRequests)
    .innerJoin(works, eq(works.id, tasteRequests.workId))
    .innerJoin(users, eq(users.id, tasteRequests.requesterId))
    .where(eq(works.userId, ownerId))
    .orderBy(desc(tasteRequests.createdAt));
}

export async function respondTaste(owner: User, requestId: string, approve: boolean) {
  const [row] = await db
    .select({ r: tasteRequests, w: works })
    .from(tasteRequests)
    .innerJoin(works, eq(works.id, tasteRequests.workId))
    .where(eq(tasteRequests.id, requestId))
    .limit(1);
  if (!row || row.w.userId !== owner.id) throw new GardenError(k.kebun.errors.bukanMilikmu, "TIDAK_BOLEH");
  await db
    .update(tasteRequests)
    .set({ status: approve ? "diizinkan" : "ditolak" })
    .where(eq(tasteRequests.id, requestId));
  if (approve) {
    await track("garden.taste_approved", { workId: row.w.id }, owner.id);
    await notify(row.r.requesterId, { ...k.notif.cicipDisetujui(owner.name, row.w.title), url: `/karya/${row.w.id}` });
  }
}

/**
 * Siapa yang boleh membaca isi karya: pemilik, mentor pemeriksanya, pengampu/host/owner,
 * atau peminta yang diizinkan (hanya karya yang sudah diperiksa). Publikasi belum dibangun (SPEC §6.4 butir 5).
 */
export async function canReadWork(viewer: User | null, w: Work): Promise<boolean> {
  if (!viewer) return false;
  if (viewer.id === w.userId) return true;
  if (can(viewer.role, "group.readAll")) return true;
  if (viewer.role === "mentor" && (await reviewerFor(w)) === viewer.id) return true;
  if (!visibleToVisitor(w.reviewStatus)) return false;
  const [r] = await db
    .select()
    .from(tasteRequests)
    .where(and(eq(tasteRequests.workId, w.id), eq(tasteRequests.requesterId, viewer.id)))
    .limit(1);
  return r?.status === "diizinkan";
}

export async function getWork(id: string) {
  const [row] = await db
    .select({ w: works, u: { name: users.name, username: users.username }, t: seedTypes })
    .from(works)
    .innerJoin(users, eq(users.id, works.userId))
    .leftJoin(seedTypes, eq(seedTypes.id, works.seedTypeId))
    .where(eq(works.id, id))
    .limit(1);
  return row ?? null;
}

// ── Papan Siklus & notifikasi 14 hari ────────────────

/** Panen Terbaik: 5 karya emas dari siklus kelas terakhir yang sudah ditetapkan, tanpa skor (aturan 13). */
export async function panenTerbaik() {
  const [last] = await db
    .select({ c: classes, decidedAt: classCuration.decidedAt })
    .from(classCuration)
    .innerJoin(classes, eq(classes.id, classCuration.classId))
    .where(eq(classCuration.status, "ditetapkan"))
    .orderBy(desc(classCuration.decidedAt))
    .limit(1);
  if (!last) return null;
  const golds = await db
    .select({
      id: works.id,
      title: works.title,
      author: users.name,
      username: users.username,
      jenis: seedTypes.name,
      bidang: seedTypes.bidang,
    })
    .from(works)
    .innerJoin(enrollments, eq(enrollments.id, works.enrollmentId))
    .innerJoin(users, eq(users.id, works.userId))
    .leftJoin(seedTypes, eq(seedTypes.id, works.seedTypeId))
    .where(and(eq(enrollments.classId, last.c.id), eq(works.award, "emas")))
    .orderBy(asc(works.title))
    .limit(kebun.kurasi.maksPengampu);
  return { cls: last.c, decidedAt: last.decidedAt, golds };
}

/** Kirim ajakan menulis bila 14 hari tanpa karya baru; maksimal sekali per periode. */
export async function sendInactiveNotices(now = new Date()) {
  const gs = await db.select().from(gardens).where(isNotNull(gardens.lastWorkAt));
  let sent = 0;
  for (const g of gs) {
    if (!shouldSendInactiveNotice(g.lastWorkAt, g.lastInactiveNoticeAt, now)) continue;
    await notify(g.userId, { ...k.notif.kebunSepi, url: "/kebun" });
    await db.update(gardens).set({ lastInactiveNoticeAt: now }).where(eq(gardens.id, g.id));
    await track("notification.inactive_sent", {}, g.userId);
    sent++;
  }
  return sent;
}
