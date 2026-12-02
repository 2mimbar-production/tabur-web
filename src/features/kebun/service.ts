import "server-only";
import { and, asc, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { db, type Tx } from "@/db";
import {
  enrollments,
  publications,
  seedTypes,
  seeds,
  tasteRequests,
  users,
  works,
  groups,
  type Seed,
  type SeedType,
  type User,
  type Work,
} from "@/db/schema";
import { kebunConfig } from "@/config/kebun";
import { track } from "@/lib/analytics";
import { notify } from "@/features/notifikasi/notify";
import { can } from "@/lib/auth/permissions";
import { k } from "@/content/kamus";

export class GardenError extends Error {}

export type PlantView = {
  id: string;
  ayatRef: string;
  ideaText: string | null;
  stage: Seed["stage"];
  plotIndex: number | null;
  type: Pick<SeedType, "name" | "shape" | "leafColor" | "fruitColor" | "bidang" | "status">;
  fruits: { id: string; title: string; submittedAt: Date }[];
};

export type GardenView = {
  owner: Pick<User, "id" | "name" | "username" | "gardenPrivate">;
  hasClass: boolean;
  pocket: PlantView[];
  plants: PlantView[];
  level: number;
  xp: number;
  xpNext: number;
  counts: { benih: number; tanaman: number; buah: number };
};

function toType(t: SeedType | null): PlantView["type"] {
  if (!t) return { ...kebunConfig.fallbackSeedType, bidang: "-", status: "draf" };
  return {
    name: t.name,
    shape: t.shape,
    leafColor: t.leafColor,
    fruitColor: t.fruitColor,
    bidang: t.bidang,
    status: t.status,
  };
}

export async function getGarden(userId: string): Promise<GardenView | null> {
  const [owner] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!owner) return null;
  const rows = await db
    .select({ s: seeds, t: seedTypes })
    .from(seeds)
    .leftJoin(seedTypes, eq(seedTypes.id, seeds.seedTypeId))
    .where(eq(seeds.userId, userId))
    .orderBy(asc(seeds.createdAt));
  const ws = await db
    .select({ id: works.id, title: works.title, seedId: works.seedId, submittedAt: works.submittedAt })
    .from(works)
    .where(eq(works.userId, userId))
    .orderBy(asc(works.submittedAt));
  const [en] = await db.select({ id: enrollments.id }).from(enrollments).where(eq(enrollments.userId, userId)).limit(1);

  const all: PlantView[] = rows.map(({ s, t }) => ({
    id: s.id,
    ayatRef: s.ayatRef,
    ideaText: s.ideaText,
    stage: s.stage,
    plotIndex: s.plotIndex,
    type: toType(t),
    fruits: ws.filter((w) => w.seedId === s.id).map((w) => ({ id: w.id, title: w.title, submittedAt: w.submittedAt })),
  }));
  const pocket = all.filter((p) => p.stage === "kantong");
  const plants = all.filter((p) => p.stage !== "kantong");
  const buah = ws.length;
  const xpTotal = all.length * kebunConfig.xp.seed + plants.length * kebunConfig.xp.plant + buah * kebunConfig.xp.fruit;
  const level = 1 + Math.floor(xpTotal / kebunConfig.xp.perLevel);
  return {
    owner: { id: owner.id, name: owner.name, username: owner.username, gardenPrivate: owner.gardenPrivate },
    hasClass: !!en,
    pocket,
    plants,
    level,
    xp: xpTotal % kebunConfig.xp.perLevel,
    xpNext: kebunConfig.xp.perLevel,
    counts: { benih: pocket.length, tanaman: plants.length, buah },
  };
}

/** Tanam benih dari kantong ke petak kosong → tahap tunas (SPEC §9 butir 3). */
export async function plantSeed(user: User, seedId: string, plotIndex: number) {
  if (!Number.isInteger(plotIndex) || plotIndex < 0 || plotIndex >= kebunConfig.plotCount) {
    throw new GardenError(k.kebun.errors.petak);
  }
  await db.transaction(async (tx) => {
    const [s] = await tx.select().from(seeds).where(eq(seeds.id, seedId)).for("update").limit(1);
    if (!s || s.userId !== user.id) throw new GardenError(k.kebun.errors.bukanMilikmu);
    if (s.stage !== "kantong") throw new GardenError(k.kebun.errors.sudahDitanam);
    const [taken] = await tx
      .select({ id: seeds.id })
      .from(seeds)
      .where(and(eq(seeds.userId, user.id), eq(seeds.plotIndex, plotIndex)))
      .limit(1);
    if (taken) throw new GardenError(k.kebun.errors.petakTerisi);
    await tx.update(seeds).set({ stage: "tunas", plotIndex, plantedAt: new Date() }).where(eq(seeds.id, s.id));
    await track("garden.seed_planted", { seedId: s.id, plotIndex }, user.id, tx);
  });
}

/** Ide dari Kursi Hikmah → benih di kantong (SPEC §9 butir 2). */
export async function addSeedFromIdea(
  input: { userId: string; enrollmentId: string; ideaId: string; ayatRef: string; bidang: string; text: string },
  tx: Tx,
) {
  const [t] = await tx
    .select()
    .from(seedTypes)
    .where(sql`lower(${seedTypes.bidang}) = lower(${input.bidang.trim()})`)
    .limit(1);
  const [s] = await tx
    .insert(seeds)
    .values({
      userId: input.userId,
      enrollmentId: input.enrollmentId,
      ideaRef: input.ideaId,
      ayatRef: input.ayatRef,
      ideaText: input.text,
      seedTypeId: t?.id ?? null,
    })
    .returning();
  return s!;
}

/** Kegiatan belajar menyiram tanaman: tunas → pohon (aturan di config/kebun.ts). */
export async function waterLatestPlant(userId: string, tx: Tx) {
  const [p] = await tx
    .select()
    .from(seeds)
    .where(and(eq(seeds.userId, userId), eq(seeds.stage, "tunas")))
    .orderBy(asc(seeds.plantedAt))
    .limit(1);
  if (p) await tx.update(seeds).set({ stage: "pohon" }).where(eq(seeds.id, p.id));
}

/** Karya menempel ke tanaman pilihan (default: tanaman terakhir) dan tanaman naik ke berbuah. */
export async function attachWorkToPlant(userId: string, preferredSeedId: string | undefined, tx: Tx) {
  if (preferredSeedId) {
    const [s] = await tx.select().from(seeds).where(eq(seeds.id, preferredSeedId)).limit(1);
    if (s && s.userId === userId && s.stage !== "kantong") {
      await tx.update(seeds).set({ stage: "berbuah" }).where(eq(seeds.id, s.id));
      return s.id;
    }
  }
  if (kebunConfig.attachWorkTo !== "latest_plant") return null;
  const [latest] = await tx
    .select()
    .from(seeds)
    .where(and(eq(seeds.userId, userId), isNotNull(seeds.plotIndex)))
    .orderBy(desc(seeds.plantedAt))
    .limit(1);
  if (!latest) return null;
  await tx.update(seeds).set({ stage: "berbuah" }).where(eq(seeds.id, latest.id));
  return latest.id;
}

// ── Kebun teman & izin mencicipi (SPEC §9 butir 5) ──

export async function getUserByUsername(username: string) {
  const [u] = await db.select().from(users).where(eq(users.username, username)).limit(1);
  return u ?? null;
}

export async function myTasteStatuses(requesterId: string, workIds: string[]) {
  if (workIds.length === 0) return {} as Record<string, string>;
  const rows = await db
    .select()
    .from(tasteRequests)
    .where(and(eq(tasteRequests.requesterId, requesterId), inArray(tasteRequests.workId, workIds)));
  return Object.fromEntries(rows.map((r) => [r.workId, r.status]));
}

export async function requestTaste(user: User, workId: string) {
  const [w] = await db.select().from(works).where(eq(works.id, workId)).limit(1);
  if (!w) throw new GardenError(k.kebun.errors.karyaTidakAda);
  if (w.userId === user.id) throw new GardenError(k.kebun.errors.milikSendiri);
  const [owner] = await db.select().from(users).where(eq(users.id, w.userId)).limit(1);
  if (!owner || owner.gardenPrivate) throw new GardenError(k.kebun.errors.privat);
  const [r] = await db
    .insert(tasteRequests)
    .values({ workId, requesterId: user.id })
    .onConflictDoNothing({ target: [tasteRequests.workId, tasteRequests.requesterId] })
    .returning();
  if (r) {
    await track("garden.taste_requested", { workId }, user.id);
    await notify(owner.id, { ...k.notif.mintaCicip(user.name, w.title), url: "/kebun?tab=izin" });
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
  if (!row || row.w.userId !== owner.id) throw new GardenError(k.kebun.errors.bukanMilikmu);
  await db
    .update(tasteRequests)
    .set({ status: approve ? "diizinkan" : "ditolak" })
    .where(eq(tasteRequests.id, requestId));
  if (approve) {
    await track("garden.taste_approved", { workId: row.w.id }, owner.id);
    await notify(row.r.requesterId, { ...k.notif.cicipDisetujui(owner.name, row.w.title), url: `/karya/${row.w.id}` });
  }
}

export async function setGardenPrivate(user: User, value: boolean) {
  await db.update(users).set({ gardenPrivate: value }).where(eq(users.id, user.id));
}

/**
 * Siapa yang boleh membaca isi karya: pemilik, peminta yang diizinkan,
 * mentor kelompoknya, pengampu/host/owner, atau semua orang bila dipublikasikan.
 */
export async function canReadWork(viewer: User | null, w: Work): Promise<boolean> {
  const [pub] = await db.select().from(publications).where(eq(publications.workId, w.id)).limit(1);
  if (pub && !pub.withdrawnAt) return true;
  if (!viewer) return false;
  if (viewer.id === w.userId) return true;
  if (can(viewer.role, "group.readAll")) return true;
  if (viewer.role === "mentor") {
    const [g] = await db
      .select({ mentorId: groups.mentorId })
      .from(enrollments)
      .innerJoin(groups, eq(groups.id, enrollments.groupId))
      .where(eq(enrollments.id, w.enrollmentId))
      .limit(1);
    if (g?.mentorId === viewer.id) return true;
  }
  const [r] = await db
    .select()
    .from(tasteRequests)
    .where(and(eq(tasteRequests.workId, w.id), eq(tasteRequests.requesterId, viewer.id)))
    .limit(1);
  return r?.status === "diizinkan";
}

export async function getWork(id: string) {
  const [row] = await db
    .select({ w: works, u: { name: users.name, username: users.username } })
    .from(works)
    .innerJoin(users, eq(users.id, works.userId))
    .where(eq(works.id, id))
    .limit(1);
  return row ?? null;
}
