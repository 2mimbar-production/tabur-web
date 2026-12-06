import { beforeAll, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import * as s from "@/db/schema";
import { resetDemo } from "@/features/demo/seed";
import { closeSeminar } from "@/features/tiket/service";

const noDb = process.env.TABUR_NO_TEST_DB === "1";
const user = async (username: string) => (await db.select().from(s.users).where(eq(s.users.username, username)))[0]!;
const notif = async (userId: string, title: string) =>
  db
    .select()
    .from(s.notifications)
    .where(and(eq(s.notifications.userId, userId), eq(s.notifications.title, title)));

describe.skipIf(noDb)("tutup seminar memberi tahu peserta (temuan simulasi S7, S9)", () => {
  beforeAll(async () => {
    await resetDemo(db as never);
  });

  it("yang hadir diajak ke kelas lanjutan; yang hangus diberi tahu; yang sudah terdaftar tidak diajak", async () => {
    const [maryam, ahmad, nadia] = await Promise.all(["maryam", "ahmad", "nadia"].map(user));
    const [kelas] = await db
      .insert(s.classes)
      .values({ slug: "kelas-lanjutan-uji", title: "Kelas Lanjutan Uji", cycleNo: 9, status: "buka", price: 150000 })
      .returning();
    const [sem] = await db
      .insert(s.seminars)
      .values({ slug: "seminar-tutup-uji", title: "Seminar Tutup Uji", status: "buka", classId: kelas!.id })
      .returning();
    await db.insert(s.tickets).values([
      { seminarId: sem!.id, userId: maryam.id, code: "TBR-TUTUP1", agreeHangus: true, status: "hadir" },
      { seminarId: sem!.id, userId: nadia.id, code: "TBR-TUTUP2", agreeHangus: true, status: "hadir" },
      { seminarId: sem!.id, userId: ahmad.id, code: "TBR-TUTUP3", agreeHangus: true },
    ]);
    // Nadia sudah mendaftar kelas lanjutan → tidak perlu diajak lagi
    await db.insert(s.enrollments).values({ classId: kelas!.id, userId: nadia.id, status: "menunggu_kh" });

    expect(await closeSeminar(sem!.id)).toBe(1);
    const ajak = await notif(maryam.id, "Lanjutkan ke kelas Kelas Lanjutan Uji");
    expect(ajak).toHaveLength(1);
    expect(ajak[0]!.url).toBe("/kelas/kelas-lanjutan-uji");
    expect(await notif(nadia.id, "Lanjutkan ke kelas Kelas Lanjutan Uji")).toHaveLength(0);
    expect(await notif(ahmad.id, "Lanjutkan ke kelas Kelas Lanjutan Uji")).toHaveLength(0);
    expect(await notif(ahmad.id, "Tiketmu hangus")).toHaveLength(1);
    expect(await notif(maryam.id, "Tiketmu hangus")).toHaveLength(0);
  });
});
