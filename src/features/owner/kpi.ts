import "server-only";
import { and, count, desc, eq, sql, sum } from "drizzle-orm";
import { db } from "@/db";
import { donations, enrollments, events, users, works } from "@/db/schema";

/** Target KPI (Master Web Tabur). TODO(produser): pastikan angka target final. */
export const KPI_TARGET = {
  pesertaSeminar: 500,
  konversiSeminarKelas: 0.1,
  kelasDariYoutube: 0.2,
  penyelesaianKelas: 0.6,
  kepuasanSeminar: 4,
};

async function countEvent(name: string) {
  const [r] = await db.select({ n: count() }).from(events).where(eq(events.name, name));
  return r?.n ?? 0;
}

export async function ownerKpi() {
  const [tiketDibuat, hadir, hangus, kelasDibayar] = await Promise.all([
    countEvent("ticket.created"),
    countEvent("ticket.checked_in"),
    countEvent("ticket.expired"),
    countEvent("class.paid"),
  ]);
  const [dariTiket] = await db
    .select({ n: count() })
    .from(events)
    .where(and(eq(events.name, "class.paid"), sql`(${events.props}->>'punyaTiket')::boolean = true`));
  const [dariYoutube] = await db
    .select({ n: count() })
    .from(events)
    .where(and(eq(events.name, "class.paid"), sql`${events.props}->'utm'->>'utm_source' = 'youtube'`));
  const [{ total: opened }] = (await db
    .select({ total: count() })
    .from(enrollments)
    .where(eq(enrollments.status, "terbuka"))) as [{ total: number }];
  const [{ n: selesai }] = (await db
    .select({ n: sql<number>`count(distinct ${works.enrollmentId})::int` })
    .from(works)) as [{ n: number }];
  const [sed] = await db
    .select({ total: sum(donations.amount), n: count() })
    .from(donations)
    .where(and(eq(donations.status, "paid"), eq(donations.kind, "sedekah_tiket")));
  const [wkf] = await db
    .select({ total: sum(donations.amount), n: count() })
    .from(donations)
    .where(and(eq(donations.status, "paid"), eq(donations.kind, "wakaf")));
  const [survey] = await db
    .select({ avg: sql<number | null>`avg((${events.props}->>'skor')::numeric)::float`, n: count() })
    .from(events)
    .where(eq(events.name, "survey.submitted"));
  const klas = await db
    .select({ c: enrollments.classification, n: count() })
    .from(enrollments)
    .groupBy(enrollments.classification);
  const sumber = await db
    .select({ s: sql<string>`coalesce(${events.props}->>'sumber', '-')`, n: count() })
    .from(events)
    .where(eq(events.name, "ticket.created"))
    .groupBy(sql`1`)
    .orderBy(desc(count()));

  return {
    tiket: { dibuat: tiketDibuat, hadir, hangus },
    kelas: {
      dibayar: kelasDibayar,
      dariTiket: dariTiket?.n ?? 0,
      konversi: tiketDibuat ? (dariTiket?.n ?? 0) / tiketDibuat : 0,
      dariYoutube: dariYoutube?.n ?? 0,
      porsiYoutube: kelasDibayar ? (dariYoutube?.n ?? 0) / kelasDibayar : 0,
    },
    penyelesaian: { terbuka: opened, berkarya: selesai, rasio: opened ? selesai / opened : 0 },
    sedekah: { total: Number(sed?.total ?? 0), n: sed?.n ?? 0 },
    wakaf: { total: Number(wkf?.total ?? 0), n: wkf?.n ?? 0 },
    kepuasan: { rata: survey?.avg ?? null, n: survey?.n ?? 0 },
    klasifikasi: Object.fromEntries(klas.map((r) => [r.c ?? "belum", r.n])) as Record<string, number>,
    sumber,
  };
}

export async function recentEvents(limit = 40) {
  return db
    .select({ e: events, name: users.name })
    .from(events)
    .leftJoin(users, eq(users.id, events.userId))
    .orderBy(desc(events.occurredAt))
    .limit(limit);
}

export async function enrollmentsForClassification() {
  return db
    .select({
      id: enrollments.id,
      classification: enrollments.classification,
      name: users.name,
      stage: enrollments.stage,
    })
    .from(enrollments)
    .innerJoin(users, eq(users.id, enrollments.userId))
    .orderBy(users.name);
}
