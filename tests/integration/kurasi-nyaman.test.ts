import { beforeAll, describe, expect, it } from "vitest";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import * as s from "@/db/schema";
import { resetDemo } from "@/features/demo/seed";
import { pengampuView, saveReportNote, sendToPengampu } from "@/features/kurasi/service";

const noDb = process.env.TABUR_NO_TEST_DB === "1";

describe.skipIf(noDb)("kurasi yang lebih nyaman (keputusan #113)", () => {
  beforeAll(async () => {
    await resetDemo(db as never);
  });

  it("seed: semua petani di kelas yang sudah ditetapkan punya catatan rapor (evaluasi B6)", async () => {
    const ditetapkan = await db.select().from(s.classCuration).where(eq(s.classCuration.status, "ditetapkan"));
    expect(ditetapkan.length).toBeGreaterThan(0);
    const es = await db
      .select({ id: s.enrollments.id })
      .from(s.enrollments)
      .where(
        inArray(
          s.enrollments.classId,
          ditetapkan.map((d) => d.classId),
        ),
      );
    expect(es.length).toBeGreaterThan(0);
    const notes = await db
      .select()
      .from(s.reportNotes)
      .where(
        inArray(
          s.reportNotes.enrollmentId,
          es.map((e) => e.id),
        ),
      );
    expect(notes).toHaveLength(es.length);
    expect(notes.every((n) => n.note.trim().length > 0)).toBe(true);
  });

  it("tabel pengampu: tiap kelompok membawa tanggal kirim dan jumlah pilihan mentor", async () => {
    const view = await pengampuView();
    const kelas = view.find((v) => v.cls.slug === "indahkan-lukamu")!;
    const terkirim = kelas.groups.filter((g) => g.status === "dikirim_mentor");
    const belum = kelas.groups.filter((g) => g.status !== "dikirim_mentor");
    expect(terkirim.length).toBeGreaterThan(0);
    expect(belum.length).toBeGreaterThan(0); // pengampu melihat siapa yang ditunggu
    expect(terkirim.every((g) => g.sentAt instanceof Date)).toBe(true);
    expect(belum.every((g) => g.sentAt === null)).toBe(true);
    expect(kelas.groups.some((g) => g.pilihanMentor > 0)).toBe(true);
  });

  it("mentor mengirim kelompok → pengampu diberi tahu berapa kelompok lagi (temuan simulasi S5)", async () => {
    const [hasan] = await db.select().from(s.users).where(eq(s.users.username, "mentor-hasan"));
    const [pengampu] = await db.select().from(s.users).where(eq(s.users.username, "pengampu"));
    const [g] = await db
      .select()
      .from(s.groups)
      .where(and(eq(s.groups.mentorId, hasan!.id), eq(s.groups.name, "Kelompok 1")));
    const es = await db.select().from(s.enrollments).where(eq(s.enrollments.groupId, g!.id));
    await db
      .update(s.works)
      .set({ reviewStatus: "diperiksa" })
      .where(
        inArray(
          s.works.enrollmentId,
          es.map((e) => e.id),
        ),
      );
    for (const e of es) await saveReportNote(hasan!, e.id, "Catatan uji.");
    await sendToPengampu(hasan!, g!.id);
    const n = await db
      .select()
      .from(s.notifications)
      .where(and(eq(s.notifications.userId, pengampu!.id), eq(s.notifications.title, "Pilihan mentor masuk")));
    expect(n).toHaveLength(1);
    expect(n[0]!.body).toMatch(/Kelompok 1/);
    expect(n[0]!.body).toMatch(/Semua kelompok sudah dikirim/);
    expect(n[0]!.url).toBe("/pengampu");
  });
});
