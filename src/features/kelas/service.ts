import "server-only";
import { and, asc, count, eq, inArray, isNull, lte, sql } from "drizzle-orm";
import { db, type Tx } from "@/db";
import {
  channelMembers,
  channels,
  classes,
  consents,
  enrollments,
  groups,
  jobs,
  orders,
  tickets,
  users,
  type User,
} from "@/db/schema";
import { kursiHikmah } from "@/integrations/kursi-hikmah";
import { payments } from "@/integrations/payments";
import { track } from "@/lib/analytics";
import { orderId as makeOrderId } from "@/lib/format";
import { program } from "@/config/program";
import { k } from "@/content/kamus";
import { notify } from "@/features/notifikasi/notify";

export class ClassError extends Error {}

/** Harga kelas siap dibayar bila sudah diisi dan lebih dari 0 (Midtrans menolak Rp0). */
export function hargaSiap(price: number | null): price is number {
  return price !== null && price > 0;
}

export async function listClasses() {
  return db.select().from(classes).orderBy(asc(classes.cycleNo));
}

export async function getClassBySlug(slug: string) {
  const [c] = await db.select().from(classes).where(eq(classes.slug, slug)).limit(1);
  return c ?? null;
}

export async function getClassById(id: string) {
  const [c] = await db.select().from(classes).where(eq(classes.id, id)).limit(1);
  return c ?? null;
}

export async function getEnrollment(classId: string, userId: string) {
  const [e] = await db
    .select()
    .from(enrollments)
    .where(and(eq(enrollments.classId, classId), eq(enrollments.userId, userId)))
    .limit(1);
  return e ?? null;
}

export async function activeEnrollmentsOf(userId: string) {
  return db
    .select({ enrollment: enrollments, cls: classes })
    .from(enrollments)
    .innerJoin(classes, eq(classes.id, enrollments.classId))
    .where(eq(enrollments.userId, userId));
}

/** Checkout kelas (SPEC §6.2): dua persetujuan wajib, harga kosong tidak bisa dibayar. */
export async function startCheckout(input: {
  user: User;
  slug: string;
  agreeNoRefund: boolean;
  agreeAnalitik: boolean;
  utm: Record<string, string>;
}) {
  const c = await getClassBySlug(input.slug);
  if (!c || c.status === "draf") throw new ClassError(k.kelas.errors.tidakAda);
  if (c.status !== "buka") throw new ClassError(k.kelas.errors.tutup);
  if (!hargaSiap(c.price)) throw new ClassError(k.kelas.hargaMenyusul);
  if (!input.agreeNoRefund || !input.agreeAnalitik) throw new ClassError(k.kelas.errors.persetujuan);
  if (await getEnrollment(c.id, input.user.id)) throw new ClassError(k.kelas.errors.sudahTerdaftar);

  const oid = makeOrderId("KLS");
  const [ticketRow] = await db
    .select({ status: tickets.status })
    .from(tickets)
    .where(eq(tickets.userId, input.user.id))
    .limit(1);

  await db.transaction(async (tx) => {
    await tx.insert(orders).values({
      classId: c.id,
      userId: input.user.id,
      orderId: oid,
      amount: c.price!,
      utm: input.utm,
    });
    await tx.insert(consents).values([
      { userId: input.user.id, type: "no_refund", contextId: c.id },
      { userId: input.user.id, type: "analitik_program", contextId: c.id },
    ]);
    await track(
      "class.checkout_started",
      {
        classId: c.id,
        amount: c.price,
        utm: input.utm,
        punyaTiket: !!ticketRow,
        hadirSeminar: ticketRow?.status === "hadir",
      },
      input.user.id,
      tx,
    );
  });

  const t = await payments.kelas.createTransaction({
    orderId: oid,
    amount: c.price,
    customer: { firstName: input.user.name, email: input.user.email, phone: input.user.phone ?? undefined },
    items: [{ id: c.slug, name: c.title, price: c.price, quantity: 1 }],
  });
  return { redirectUrl: t.redirectUrl, orderId: oid };
}

/** Order kelas lunas → enrollment menunggu_kh (dalam transaksi notifikasi). */
export async function onClassOrderPaid(orderRowId: string, tx: Tx) {
  const [o] = await tx.select().from(orders).where(eq(orders.id, orderRowId)).limit(1);
  if (!o) return null;
  const [t] = await tx.select({ status: tickets.status }).from(tickets).where(eq(tickets.userId, o.userId)).limit(1);
  await track(
    "class.paid",
    { classId: o.classId, amount: o.amount, utm: o.utm ?? {}, punyaTiket: !!t, hadirSeminar: t?.status === "hadir" },
    o.userId,
    tx,
  );
  const [e] = await tx
    .insert(enrollments)
    .values({ classId: o.classId, userId: o.userId, orderId: o.orderId, status: "menunggu_kh" })
    .onConflictDoNothing({ target: [enrollments.classId, enrollments.userId] })
    .returning();
  return e ?? null;
}

/**
 * Panggil Kursi Hikmah untuk membuka kelas. Gagal → masuk antrean coba ulang
 * dengan backoff (SPEC §6.2 butir 6).
 */
export async function requestOpenEnrollment(enrollmentId: string): Promise<"terbuka" | "antre"> {
  const [row] = await db
    .select({ e: enrollments, c: classes, u: users })
    .from(enrollments)
    .innerJoin(classes, eq(classes.id, enrollments.classId))
    .innerJoin(users, eq(users.id, enrollments.userId))
    .where(eq(enrollments.id, enrollmentId))
    .limit(1);
  if (!row) throw new ClassError("Enrollment tidak ditemukan");
  if (row.e.status === "terbuka") return "terbuka";
  try {
    const r = await kursiHikmah.openEnrollment({
      thalibId: row.u.thalibId,
      classSlug: row.c.slug,
      orderId: row.e.orderId ?? row.e.id,
    });
    await markEnrollmentOpen(enrollmentId, r);
    return "terbuka";
  } catch (err) {
    await enqueueOpenRetry(enrollmentId, String((err as Error).message ?? err));
    return "antre";
  }
}

const jobForEnrollment = (enrollmentId: string) =>
  and(eq(jobs.kind, "kh.openEnrollment"), sql`${jobs.payload}->>'enrollmentId' = ${enrollmentId}`);

async function enqueueOpenRetry(enrollmentId: string, error: string) {
  const [existing] = await db
    .select({ id: jobs.id })
    .from(jobs)
    .where(and(jobForEnrollment(enrollmentId), isNull(jobs.doneAt), isNull(jobs.failedAt)))
    .limit(1);
  if (existing) return;
  await db.insert(jobs).values({
    kind: "kh.openEnrollment",
    payload: { enrollmentId },
    attempts: 1,
    lastError: error,
    runAfter: new Date(Date.now() + program.retryBackoffSeconds[0] * 1000),
  });
}

/** Jalankan antrean yang jatuh tempo (dipanggil cron atau tombol host). */
export async function runDueJobs(force = false) {
  const due = await db
    .select()
    .from(jobs)
    .where(and(isNull(jobs.doneAt), isNull(jobs.failedAt), ...(force ? [] : [lte(jobs.runAfter, new Date())])))
    .limit(20);
  const results: { id: string; ok: boolean }[] = [];
  for (const j of due) {
    if (j.kind !== "kh.openEnrollment") continue;
    const enrollmentId = String(j.payload.enrollmentId);
    const [row] = await db
      .select({ e: enrollments, c: classes, u: users })
      .from(enrollments)
      .innerJoin(classes, eq(classes.id, enrollments.classId))
      .innerJoin(users, eq(users.id, enrollments.userId))
      .where(eq(enrollments.id, enrollmentId))
      .limit(1);
    if (!row || row.e.status === "terbuka") {
      await db.update(jobs).set({ doneAt: new Date() }).where(eq(jobs.id, j.id));
      results.push({ id: j.id, ok: true });
      continue;
    }
    try {
      const r = await kursiHikmah.openEnrollment({
        thalibId: row.u.thalibId,
        classSlug: row.c.slug,
        orderId: row.e.orderId ?? row.e.id,
      });
      await markEnrollmentOpen(enrollmentId, r);
      await db
        .update(jobs)
        .set({ doneAt: new Date(), attempts: j.attempts + 1 })
        .where(eq(jobs.id, j.id));
      results.push({ id: j.id, ok: true });
    } catch (err) {
      const attempts = j.attempts + 1;
      const delays = program.retryBackoffSeconds;
      const exhausted = attempts > delays.length;
      await db
        .update(jobs)
        .set({
          attempts,
          lastError: String((err as Error).message ?? err),
          runAfter: new Date(Date.now() + (delays[Math.min(attempts - 1, delays.length - 1)] ?? 3600) * 1000),
          failedAt: exhausted ? new Date() : null,
        })
        .where(eq(jobs.id, j.id));
      results.push({ id: j.id, ok: false });
    }
  }
  return results;
}

/** Pilih grup mentor dengan anggota paling sedikit yang belum penuh (pembagian merata). */
export async function pickGroup(classId: string, tx: Tx) {
  const [c] = await tx.select().from(classes).where(eq(classes.id, classId)).limit(1);
  const cap = c?.mentorCapacity ?? program.defaultMentorCapacity;
  const gs = await tx.select().from(groups).where(eq(groups.classId, classId)).orderBy(asc(groups.createdAt));
  if (gs.length === 0) return null;
  const counts = await tx
    .select({ groupId: enrollments.groupId, n: count() })
    .from(enrollments)
    .where(
      and(
        eq(enrollments.classId, classId),
        inArray(
          enrollments.groupId,
          gs.map((g) => g.id),
        ),
      ),
    )
    .groupBy(enrollments.groupId);
  const byId = new Map(counts.map((r) => [r.groupId, r.n]));
  const candidates = gs
    .map((g) => ({ g, n: byId.get(g.id) ?? 0 }))
    .filter((x) => x.n < cap)
    .sort((a, b) => a.n - b.n);
  // TODO(produser): bila semua grup penuh, perlu mentor baru. Untuk sekarang petani menunggu tanpa grup.
  return candidates[0]?.g ?? null;
}

/** Tandai kelas terbuka, masukkan grup mentor & kanal chat, kirim notifikasi (SPEC §6.2 butir 5). */
export async function markEnrollmentOpen(
  enrollmentId: string,
  r: { khEnrollmentId: string; classUrl?: string | null },
  via: "kursi-hikmah" | "manual" = "kursi-hikmah",
) {
  const result = await db.transaction(async (tx) => {
    const [e] = await tx.select().from(enrollments).where(eq(enrollments.id, enrollmentId)).for("update").limit(1);
    if (!e) throw new ClassError("Enrollment tidak ditemukan");
    if (e.status === "terbuka") return null;
    const g = e.groupId ? { id: e.groupId } : await pickGroup(e.classId, tx);
    await tx
      .update(enrollments)
      .set({
        status: "terbuka",
        khEnrollmentId: r.khEnrollmentId,
        classUrl: r.classUrl ?? e.classUrl,
        groupId: g?.id ?? null,
      })
      .where(eq(enrollments.id, e.id));
    await joinClassChannels(e.userId, e.classId, g?.id ?? null, tx);
    await track("enrollment.opened", { classId: e.classId, groupId: g?.id ?? null, via }, e.userId, tx);
    const [c] = await tx.select().from(classes).where(eq(classes.id, e.classId)).limit(1);
    await notify(e.userId, { ...k.notif.kelasTerbuka(c?.title ?? ""), url: `/kelas/${c?.slug}/masuk` }, tx);
    return e;
  });
  return result;
}

/** Forum umum kelas + grup mentor + DM ke mentor. */
export async function joinClassChannels(userId: string, classId: string, groupId: string | null, tx: Tx) {
  const forum = await tx
    .select()
    .from(channels)
    .where(and(eq(channels.classId, classId), eq(channels.kind, "forum")))
    .limit(1);
  const rows: { channelId: string; userId: string; role: string }[] = [];
  if (forum[0]) rows.push({ channelId: forum[0].id, userId, role: "anggota" });
  if (groupId) {
    const [gc] = await tx
      .select()
      .from(channels)
      .where(and(eq(channels.groupId, groupId), eq(channels.kind, "group")))
      .limit(1);
    if (gc) rows.push({ channelId: gc.id, userId, role: "anggota" });
    const [g] = await tx.select().from(groups).where(eq(groups.id, groupId)).limit(1);
    const [u] = await tx.select().from(users).where(eq(users.id, userId)).limit(1);
    if (g && u) {
      const [dm] = await tx
        .insert(channels)
        .values({ kind: "dm", name: `${u.name}`, classId, groupId })
        .returning();
      rows.push(
        { channelId: dm!.id, userId, role: "anggota" },
        { channelId: dm!.id, userId: g.mentorId, role: "mentor" },
      );
    }
  }
  if (rows.length) await tx.insert(channelMembers).values(rows).onConflictDoNothing();
}

/** Daftar enrollment yang masih menunggu Kursi Hikmah (untuk host). */
export async function pendingEnrollments() {
  return db
    .select({ e: enrollments, c: classes, u: users })
    .from(enrollments)
    .innerJoin(classes, eq(classes.id, enrollments.classId))
    .innerJoin(users, eq(users.id, enrollments.userId))
    .where(eq(enrollments.status, "menunggu_kh"));
}

/** Buka akses manual oleh host (SPEC §6.2 butir 6). */
export async function manualOpen(enrollmentId: string, hostId: string) {
  const [e] = await db.select().from(enrollments).where(eq(enrollments.id, enrollmentId)).limit(1);
  if (!e) throw new ClassError("Enrollment tidak ditemukan");
  const [c] = await db.select().from(classes).where(eq(classes.id, e.classId)).limit(1);
  // TODO(kursi-hikmah): buka akses manual perlu juga dicatat di Kursi Hikmah (kontrak belum ada).
  await markEnrollmentOpen(
    enrollmentId,
    { khEnrollmentId: `manual-${hostId.slice(0, 8)}-${Date.now()}`, classUrl: `/demo/kursi-hikmah/${c?.slug}` },
    "manual",
  );
  await db
    .update(jobs)
    .set({ doneAt: new Date() })
    .where(and(jobForEnrollment(enrollmentId), isNull(jobs.doneAt)));
}
