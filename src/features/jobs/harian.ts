import "server-only";
import { and, eq, gte, isNull, lte } from "drizzle-orm";
import { db } from "@/db";
import { seminars, tickets } from "@/db/schema";
import { reconcileAmal } from "@/features/amal/service";
import { notifyMany } from "@/features/notifikasi/notify";
import { runDueJobs } from "@/features/kelas/service";
import { refreshSharedQueue, sendInactiveNotices } from "@/features/kebun/service";
import { k } from "@/content/kamus";

/**
 * Tugas berkala harian: rekonsiliasi Amal Club dengan Tarahum (bila API tersedia), pengingat seminar H-1,
 * antrean coba ulang, ajakan menulis bila kebun 14 hari tidak bertambah, dan antrean bersama karya mandiri.
 * Dipanggil cron (`/api/cron/harian`) dan jam demo setelah waktu dimajukan.
 */
export async function jalankanTugasHarian() {
  const out: Record<string, unknown> = {};
  try {
    const r = await reconcileAmal();
    out.amal = r.supported ? `ok (${r.synced} transaksi baru)` : "dilewati: API tarik transaksi Tarahum belum tersedia";
  } catch (e) {
    out.amal = String(e);
  }
  const now = Date.now();
  const soon = await db
    .select()
    .from(seminars)
    .where(
      and(
        isNull(seminars.reminderSentAt),
        gte(seminars.startsAt, new Date(now)),
        lte(seminars.startsAt, new Date(now + 36 * 3600_000)),
      ),
    );
  for (const s of soon) {
    const holders = await db
      .select({ userId: tickets.userId })
      .from(tickets)
      .where(and(eq(tickets.seminarId, s.id), eq(tickets.status, "aktif")));
    await notifyMany(
      holders.map((h) => h.userId),
      { ...k.notif.pengingatSeminar(s.title), url: "/akun" },
    );
    await db.update(seminars).set({ reminderSentAt: new Date() }).where(eq(seminars.id, s.id));
  }
  out.pengingat = soon.length;
  out.jobs = (await runDueJobs()).length;
  out.ajakanKebun = await sendInactiveNotices();
  out.antreanBersama = await refreshSharedQueue();
  return out;
}
