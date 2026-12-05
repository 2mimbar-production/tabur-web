import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import * as s from "@/db/schema";
import { resetDemo } from "@/features/demo/seed";
import { majukanWaktu, jamDemoTotal } from "@/features/demo/jam";
import { mentorReviewQueue } from "@/features/kebun/service";
import { env } from "@/lib/env";

const noDb = process.env.TABUR_NO_TEST_DB === "1";
const user = async (username: string) => (await db.select().from(s.users).where(eq(s.users.username, username)))[0]!;

describe.skipIf(noDb)("jam demo (basis data uji)", () => {
  beforeAll(async () => {
    await resetDemo(db as never);
  });

  it("memajukan waktu menggeser semua tanggal dan menjalankan tugas harian", async () => {
    const hasan = await user("mentor-hasan");
    const q = await mentorReviewQueue(hasan);
    const rafi = q.untukku.find((x) => x.w.title === "Doa di Ujung Malam")!.w;
    const [sebelum] = await db.select().from(s.works).where(eq(s.works.id, rafi.id));

    const r = await majukanWaktu(8, null);
    expect(r.total).toBe(8);
    expect(await jamDemoTotal()).toBe(8);

    const [sesudah] = await db.select().from(s.works).where(eq(s.works.id, rafi.id));
    expect(sebelum!.createdAt.getTime() - sesudah!.createdAt.getTime()).toBe(8 * 86_400_000);
    // 7 hari tanpa diperiksa → tugas harian memindahkannya ke antrean bersama
    const q2 = await mentorReviewQueue(hasan);
    expect(q2.bersama.map((x) => x.w.id)).toContain(rafi.id);
  });

  it("menolak jumlah hari di luar batas dan di luar mode demo", async () => {
    await expect(majukanWaktu(0, null)).rejects.toThrow();
    await expect(majukanWaktu(61, null)).rejects.toThrow();
    const asli = env.demoMode;
    (env as { demoMode: boolean }).demoMode = false;
    try {
      await expect(majukanWaktu(1, null)).rejects.toThrow(/mode demo/);
    } finally {
      (env as { demoMode: boolean }).demoMode = asli;
    }
  });

  it("reset demo mengembalikan jam ke nol", async () => {
    await resetDemo(db as never);
    expect(await jamDemoTotal()).toBe(0);
  });
});
