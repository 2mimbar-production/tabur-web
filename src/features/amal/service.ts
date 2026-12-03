import "server-only";
import { and, asc, count, desc, eq, inArray, sql, sum } from "drizzle-orm";
import { db, type Tx } from "@/db";
import { amalPrograms, amalTransactions, users, type AmalMilestone, type AmalProgram } from "@/db/schema";
import { tarahum, type TarahumTransaction, type TarahumTxStatus } from "@/integrations/tarahum";
import { track } from "@/lib/analytics";
import { env } from "@/lib/env";
import { k } from "@/content/kamus";

/**
 * Tabur Amal Club (SPEC §7.4).
 * - Program wakaf diinput host, masing-masing tertaut ke satu fundraiser Tarahum.
 * - Donasi terjadi di Tarahum (sumber kebenaran). Transaksi dikirim ke Tabur lewat webhook
 *   dan dicerminkan di `amal_transactions` (unik per ID transaksi Tarahum).
 * - Dana terkumpul = jumlah transaksi berstatus `berhasil`, dihitung ulang setiap ada perubahan.
 *
 * TODO(produser): sedekah tiket seminar (Midtrans merchant Tarahum, tabel `donations`) tidak lagi
 * dihitung ke progres program Amal Club. Bila perlu ikut, sedekah harus dicatat Tarahum di fundraiser
 * tertentu lalu masuk lewat webhook yang sama, bukan dijumlahkan di Tabur.
 */

export class AmalError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

// ── Tampilan publik ───────────────────────────────────

export type MilestoneView = AmalMilestone & { reached: boolean };
export type ProgramView = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  status: AmalProgram["status"];
  target: number;
  collected: number;
  percent: number;
  donorCount: number;
  lastTransactionAt: string | null;
  milestones: MilestoneView[];
  nextMilestone: AmalMilestone | null;
  updatedAt: string;
};

export function percentOf(collected: number, target: number) {
  if (target <= 0) return 0;
  return Math.floor((collected / target) * 1000) / 10;
}

export function toView(p: AmalProgram): ProgramView {
  const milestones = [...p.milestones]
    .sort((a, b) => a.target - b.target)
    .map((m) => ({ ...m, reached: p.collected >= m.target }));
  return {
    id: p.id,
    slug: p.slug,
    title: p.title,
    description: p.description,
    status: p.status,
    target: p.target,
    collected: p.collected,
    percent: percentOf(p.collected, p.target),
    donorCount: p.donorCount,
    lastTransactionAt: p.lastTransactionAt?.toISOString() ?? null,
    milestones,
    nextMilestone: milestones.find((m) => !m.reached) ?? null,
    updatedAt: p.updatedAt.toISOString(),
  };
}

/** Program yang dipilih host untuk tampil (status `tampil` lalu `selesai`). */
export async function publicPrograms(): Promise<ProgramView[]> {
  const rows = await db
    .select()
    .from(amalPrograms)
    .where(inArray(amalPrograms.status, ["tampil", "selesai"]))
    .orderBy(sql`${amalPrograms.status} = 'selesai'`, asc(amalPrograms.sortOrder), asc(amalPrograms.createdAt));
  return rows.map(toView);
}

export async function publicProgram(slug: string) {
  const [p] = await db
    .select()
    .from(amalPrograms)
    .where(and(eq(amalPrograms.slug, slug), inArray(amalPrograms.status, ["tampil", "selesai"])))
    .limit(1);
  return p ?? null;
}

/** Donasi terbaru yang berhasil. Nama hanya bila donatur mengizinkan; selain itu null ("Hamba Allah"). */
export async function recentDonations(programId: string, limit = 5) {
  return db
    .select({
      id: amalTransactions.id,
      name: amalTransactions.donorName,
      amount: amalTransactions.amount,
      at: amalTransactions.transactedAt,
    })
    .from(amalTransactions)
    .where(and(eq(amalTransactions.programId, programId), eq(amalTransactions.status, "berhasil")))
    .orderBy(desc(amalTransactions.transactedAt))
    .limit(limit);
}

// ── Transaksi dari Tarahum ────────────────────────────

/** Urutan status: status yang lebih "akhir" tidak bisa ditimpa yang lebih awal (pengiriman tidak berurutan). */
const RANK: Record<TarahumTxStatus, number> = { menunggu: 0, gagal: 1, berhasil: 1, dikembalikan: 2 };

export function canTransition(from: TarahumTxStatus, to: TarahumTxStatus) {
  if (from === to) return false;
  if (to === "dikembalikan") return from === "berhasil";
  return RANK[to] > RANK[from];
}

/** Hitung ulang dana terkumpul satu program dari transaksi berhasil (bukan menambah angka). */
export async function recomputeProgram(programId: string, tx: Tx | typeof db = db) {
  const [agg] = await tx
    .select({
      total: sum(amalTransactions.amount),
      n: count(),
      last: sql<Date | null>`max(${amalTransactions.transactedAt})`,
    })
    .from(amalTransactions)
    .where(and(eq(amalTransactions.programId, programId), eq(amalTransactions.status, "berhasil")));
  const [p] = await tx
    .update(amalPrograms)
    .set({
      collected: Number(agg?.total ?? 0),
      donorCount: agg?.n ?? 0,
      lastTransactionAt: agg?.last ? new Date(agg.last) : null,
    })
    .where(eq(amalPrograms.id, programId))
    .returning();
  return p!;
}

export type RecordResult = {
  duplicate: boolean;
  status: TarahumTxStatus;
  programId: string | null;
  collected: number | null;
};

/**
 * Catat satu transaksi fundraiser dari Tarahum. Idempoten per `transactionId`.
 * Transaksi untuk fundraiser yang belum terdaftar tetap disimpan (program null) agar bisa diperiksa,
 * dan otomatis dihitung saat host mendaftarkan fundraiser tersebut.
 */
export async function recordTransaction(t: TarahumTransaction, via: "webhook" | "rekonsiliasi" = "webhook") {
  return db.transaction(async (tx): Promise<RecordResult> => {
    const [program] = await tx
      .select()
      .from(amalPrograms)
      .where(eq(amalPrograms.tarahumFundraiserId, t.fundraiserId))
      .for("update")
      .limit(1);
    const [existing] = await tx
      .select()
      .from(amalTransactions)
      .where(eq(amalTransactions.tarahumTransactionId, t.transactionId))
      .for("update")
      .limit(1);

    if (existing) {
      if (existing.tarahumFundraiserId !== t.fundraiserId || existing.amount !== t.amount) {
        // Data inti transaksi tidak boleh berubah; jangan percaya kiriman yang berbeda.
        throw new AmalError("Transaksi bertentangan dengan data sebelumnya", 409);
      }
      if (!canTransition(existing.status, t.status)) {
        return { duplicate: true, status: existing.status, programId: existing.programId, collected: null };
      }
      await tx
        .update(amalTransactions)
        .set({ status: t.status, transactedAt: new Date(t.transactedAt) })
        .where(eq(amalTransactions.id, existing.id));
    } else {
      let userId: string | null = null;
      if (t.donor?.thalibId) {
        const [u] = await tx.select({ id: users.id }).from(users).where(eq(users.thalibId, t.donor.thalibId)).limit(1);
        userId = u?.id ?? null;
      }
      await tx.insert(amalTransactions).values({
        tarahumTransactionId: t.transactionId,
        tarahumFundraiserId: t.fundraiserId,
        programId: program?.id ?? null,
        amount: t.amount,
        status: t.status,
        transactedAt: new Date(t.transactedAt),
        donorName: t.donor?.name ?? null,
        userId,
        via,
      });
    }

    const becamePaid = t.status === "berhasil" && existing?.status !== "berhasil";
    let collected: number | null = null;
    if (program) {
      collected = (await recomputeProgram(program.id, tx)).collected;
      if (becamePaid) {
        const [row] = await tx
          .select({ userId: amalTransactions.userId })
          .from(amalTransactions)
          .where(eq(amalTransactions.tarahumTransactionId, t.transactionId));
        await track("amal.donated", { programId: program.id, amount: t.amount }, row?.userId ?? null, tx);
      }
    }
    return { duplicate: false, status: t.status, programId: program?.id ?? null, collected };
  });
}

/**
 * Rekonsiliasi: tarik transaksi dari Tarahum untuk menutup webhook yang terlewat.
 * TODO(tarahum): adapter belum punya API tarik transaksi, sehingga langkah ini dilewati.
 */
export async function reconcileAmal() {
  const programs = await db
    .select()
    .from(amalPrograms)
    .where(inArray(amalPrograms.status, ["tampil", "selesai"]));
  let synced = 0;
  for (const p of programs) {
    const list = await tarahum.listTransactions(p.tarahumFundraiserId, p.lastTransactionAt);
    if (list === null) return { supported: false, synced };
    for (const t of list) {
      if (t.fundraiserId !== p.tarahumFundraiserId) continue;
      const r = await recordTransaction(t, "rekonsiliasi");
      if (!r.duplicate) synced++;
    }
  }
  return { supported: true, synced };
}

// ── Kelola program (host) ─────────────────────────────

export function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

/** Link fundraiser harus https (dan domain Tarahum bila sudah dikonfigurasi). Demo boleh memakai fundraiser tiruan. */
export function validateFundraiserUrl(raw: string) {
  const s = raw.trim();
  if (env.demoMode && /^\/demo\/tarahum\/[A-Za-z0-9_-]+$/.test(s)) return s;
  let u: URL;
  try {
    u = new URL(s);
  } catch {
    throw new AmalError(k.amal.errors.link);
  }
  if (u.protocol !== "https:") throw new AmalError(k.amal.errors.link);
  const hosts = env.tarahumFundraiserHosts;
  if (hosts.length > 0 && !hosts.some((h) => u.hostname === h || u.hostname.endsWith(`.${h}`))) {
    throw new AmalError(k.amal.errors.domain(hosts.join(", ")));
  }
  return u.toString();
}

/** Milestone ditulis satu per baris: "Nama | 50000000". */
export function parseMilestones(text: string): AmalMilestone[] {
  const out: AmalMilestone[] = [];
  for (const line of text.split(/\r?\n/)) {
    const l = line.trim();
    if (!l) continue;
    const m = l.match(/^(.+?)\s*\|\s*([\d.]+)$/);
    if (!m) throw new AmalError(k.amal.errors.milestone(l));
    const target = Number(m[2]!.replace(/\./g, ""));
    if (!Number.isFinite(target) || target <= 0) throw new AmalError(k.amal.errors.milestone(l));
    out.push({ name: m[1]!.trim(), target });
  }
  return out.sort((a, b) => a.target - b.target);
}

export const formatMilestones = (ms: AmalMilestone[]) => ms.map((m) => `${m.name} | ${m.target}`).join("\n");

export type ProgramInput = {
  id?: string;
  title: string;
  description: string;
  target: number;
  fundraiserUrl: string;
  tarahumFundraiserId: string;
  milestones: string;
  status: AmalProgram["status"];
  sortOrder: number;
};

export async function saveProgram(input: ProgramInput) {
  const title = input.title.trim();
  if (title.length < 3) throw new AmalError(k.amal.errors.judul);
  const target = Math.round(input.target);
  if (!Number.isFinite(target) || target < 100_000 || target > 1_000_000_000_000) {
    throw new AmalError(k.amal.errors.target);
  }
  const fundraiserUrl = validateFundraiserUrl(input.fundraiserUrl);
  const fid = input.tarahumFundraiserId.trim();
  if (!/^[A-Za-z0-9_.:-]{1,120}$/.test(fid)) throw new AmalError(k.amal.errors.fundraiserId);
  const milestones = parseMilestones(input.milestones);
  if (milestones.some((m) => m.target > target)) throw new AmalError(k.amal.errors.milestoneLebih);

  const [clash] = await db
    .select({ id: amalPrograms.id })
    .from(amalPrograms)
    .where(eq(amalPrograms.tarahumFundraiserId, fid))
    .limit(1);
  if (clash && clash.id !== input.id) throw new AmalError(k.amal.errors.fundraiserDipakai);

  const values = {
    title,
    description: input.description.trim() || null,
    target,
    fundraiserUrl,
    tarahumFundraiserId: fid,
    milestones,
    status: input.status,
    sortOrder: Math.round(input.sortOrder) || 0,
  };
  const id = await db.transaction(async (tx) => {
    let programId: string;
    if (input.id) {
      const [p] = await tx.update(amalPrograms).set(values).where(eq(amalPrograms.id, input.id)).returning();
      if (!p) throw new AmalError(k.amal.errors.tidakAda, 404);
      programId = p.id;
    } else {
      let slug = slugify(title) || "program";
      const [taken] = await tx.select({ id: amalPrograms.id }).from(amalPrograms).where(eq(amalPrograms.slug, slug));
      if (taken) slug = `${slug}-${Date.now().toString(36)}`;
      const [p] = await tx
        .insert(amalPrograms)
        .values({ ...values, slug })
        .returning();
      programId = p!.id;
    }
    // Transaksi yang sudah masuk sebelum fundraiser didaftarkan ikut ditautkan.
    await tx
      .update(amalTransactions)
      .set({ programId: null })
      .where(and(eq(amalTransactions.programId, programId), sql`${amalTransactions.tarahumFundraiserId} <> ${fid}`));
    await tx.update(amalTransactions).set({ programId }).where(eq(amalTransactions.tarahumFundraiserId, fid));
    await recomputeProgram(programId, tx);
    return programId;
  });
  return id;
}

export async function hostPrograms() {
  return db.select().from(amalPrograms).orderBy(asc(amalPrograms.sortOrder), asc(amalPrograms.createdAt));
}

/** Transaksi yang fundraisernya belum terdaftar sebagai program (untuk diperiksa host). */
export async function unmatchedTransactions() {
  return db
    .select({
      fundraiserId: amalTransactions.tarahumFundraiserId,
      n: count(),
      total:
        sql<number>`coalesce(sum(${amalTransactions.amount}) filter (where ${amalTransactions.status} = 'berhasil'), 0)`.mapWith(
          Number,
        ),
    })
    .from(amalTransactions)
    .where(sql`${amalTransactions.programId} is null`)
    .groupBy(amalTransactions.tarahumFundraiserId);
}

/** Ringkasan untuk KPI owner: total dana Amal Club yang berhasil (cermin dari Tarahum). */
export async function amalTotals() {
  const [r] = await db
    .select({ total: sum(amalTransactions.amount), n: count() })
    .from(amalTransactions)
    .where(and(eq(amalTransactions.status, "berhasil"), sql`${amalTransactions.programId} is not null`));
  return { total: Number(r?.total ?? 0), n: r?.n ?? 0 };
}
