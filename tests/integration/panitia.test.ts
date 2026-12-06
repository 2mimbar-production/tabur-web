import { beforeAll, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import * as s from "@/db/schema";
import { resetDemo } from "@/features/demo/seed";
import { closeSeminar } from "@/features/tiket/service";
import {
  activeAssignments,
  addStaff,
  processScan,
  removeStaff,
  roster,
  staffAccess,
  undoCheckin,
  UndoError,
} from "@/features/panitia/service";

const noDb = process.env.TABUR_NO_TEST_DB === "1";
const user = async (username: string) => (await db.select().from(s.users).where(eq(s.users.username, username)))[0]!;
const ticket = async (code: string) => (await db.select().from(s.tickets).where(eq(s.tickets.code, code)))[0]!;

describe.skipIf(noDb)("laman panitia (SPEC §6.1a)", () => {
  let seminarId = "";

  beforeAll(async () => {
    await resetDemo(db as never);
    seminarId = (await db.select().from(s.seminars).where(eq(s.seminars.slug, "indahkan-lukamu")))[0]!.id;
  });

  it("hak akses: panitia yang ditugaskan dan host boleh; petani lain ditolak", async () => {
    expect(await staffAccess(await user("panitia"), "indahkan-lukamu")).not.toBeNull();
    expect((await staffAccess(await user("host"), "indahkan-lukamu"))?.isHost).toBe(true);
    expect((await staffAccess(await user("owner"), "indahkan-lukamu"))?.isHost).toBe(true);
    expect(await staffAccess(await user("faiz"), "indahkan-lukamu")).toBeNull();
    expect(await staffAccess(await user("mentor-hasan"), "indahkan-lukamu")).toBeNull();
    expect(await staffAccess(await user("panitia"), "tidak-ada")).toBeNull();
  });

  it("daftar tiket untuk panitia tidak memuat email, WhatsApp, tanggal lahir, atau jawaban lain", async () => {
    const list = await roster(seminarId);
    expect(list.length).toBeGreaterThan(0);
    const json = JSON.stringify(list);
    expect(json).not.toContain("@contoh.test");
    expect(json).not.toContain("0800-");
    expect(json).not.toMatch(/pernah_kajian|pekerjaan|pertanyaan|sumber/);
    expect(Object.keys(list[0]!).sort()).toEqual(
      [
        "checkedInAt",
        "checkedInById",
        "checkedInByName",
        "code",
        "id",
        "kebutuhan",
        "name",
        "status",
        "undangan",
      ].sort(),
    );
    expect(list.some((t) => t.undangan)).toBe(true);
    expect(list.some((t) => t.kebutuhan)).toBe(true);
  });

  it("hijau, kuning, merah; idempoten per scanId", async () => {
    const panitia = await user("panitia");
    const a = await processScan(panitia, seminarId, { scanId: "uji-1", code: "tbr-demo02" });
    expect(a.result).toBe("masuk");
    expect(a.ticket?.checkedInByName).toBe("Panitia Tabur");
    // Kirim ulang pindaian yang sama (antrean offline) → hasil sama, tidak dihitung dua kali.
    expect((await processScan(panitia, seminarId, { scanId: "uji-1", code: "TBR-DEMO02" })).result).toBe("masuk");
    expect((await processScan(panitia, seminarId, { scanId: "uji-2", code: "TBR-DEMO02" })).result).toBe("sudah");
    expect((await processScan(panitia, seminarId, { scanId: "uji-3", code: "TBR-DEMO11" })).result).toBe("hangus");
    expect((await processScan(panitia, seminarId, { scanId: "uji-4", code: "TBR-ZZZZZZ" })).result).toBe(
      "tidak_dikenal",
    );
    const events = await db
      .select()
      .from(s.events)
      .where(and(eq(s.events.name, "ticket.checked_in"), eq(s.events.userId, (await ticket("TBR-DEMO02")).userId)));
    expect(events).toHaveLength(1);
    expect(events[0]!.props).toMatchObject({ seminarId, staffId: panitia.id });
  });

  it("tiket seminar lain → tidak berlaku", async () => {
    const [other] = await db
      .insert(s.seminars)
      .values({ slug: "seminar-lain-uji", title: "Seminar lain (uji)", status: "buka" })
      .returning();
    await db
      .insert(s.tickets)
      .values({ seminarId: other!.id, userId: (await user("ahmad")).id, code: "TBR-LAIN01", agreeHangus: true });
    const r = await processScan(await user("panitia"), seminarId, { scanId: "uji-lain", code: "TBR-LAIN01" });
    expect(r.result).toBe("seminar_lain");
    expect(r.ticket).toBeNull();
    expect((await ticket("TBR-LAIN01")).status).toBe("aktif");
  });

  it("dua panitia offline memindai tiket yang sama → yang tercatat pindaian paling awal", async () => {
    const panitia = await user("panitia");
    const host = await user("host");
    const now = new Date();
    const later = new Date(now.getTime() - 60_000);
    const earlier = new Date(now.getTime() - 120_000);
    // Host mengirim duluan, tetapi pindaiannya lebih akhir.
    expect((await processScan(host, seminarId, { scanId: "off-h", code: "TBR-DEMO03", scannedAt: later })).result).toBe(
      "masuk",
    );
    const r = await processScan(panitia, seminarId, { scanId: "off-p", code: "TBR-DEMO03", scannedAt: earlier });
    expect(r.ticket?.checkedInById).toBe(panitia.id);
    const t = await ticket("TBR-DEMO03");
    expect(t.checkedInBy).toBe(panitia.id);
    expect(t.checkedInAt?.getTime()).toBe(earlier.getTime());
    // Waktu pindaian dari masa depan dipotong ke jam server.
    const fut = await processScan(panitia, seminarId, {
      scanId: "fut",
      code: "TBR-DEMO05",
      scannedAt: new Date(now.getTime() + 3600_000),
    });
    expect(new Date(fut.ticket!.checkedInAt!).getTime()).toBeLessThanOrEqual(Date.now());
  });

  it("akun yang baru ditugaskan diberi tahu sekali (S6)", async () => {
    const umar = await user("umar");
    const host = await user("host");
    const ada = () =>
      db
        .select()
        .from(s.notifications)
        .where(and(eq(s.notifications.userId, umar.id), eq(s.notifications.title, "Kamu ditugaskan sebagai panitia")));
    await addStaff(seminarId, umar.id, host.id);
    await addStaff(seminarId, umar.id, host.id);
    const n = await ada();
    expect(n).toHaveLength(1);
    expect(n[0]!.url).toBe("/panitia/indahkan-lukamu");
    await removeStaff(seminarId, umar.id);
  });

  it("batalkan: panitia yang sama ≤ 5 menit, host kapan saja, panitia lain tidak", async () => {
    const panitia = await user("panitia");
    const faiz = await user("faiz");
    await addStaff(seminarId, faiz.id, (await user("host")).id);
    const t = await ticket("TBR-DEMO06");
    await processScan(panitia, seminarId, { scanId: "undo-1", ticketId: t.id });
    // Panitia lain tidak boleh.
    await expect(undoCheckin(faiz, seminarId, t.id)).rejects.toBeInstanceOf(UndoError);
    // Lewat 5 menit: panitia yang sama tidak boleh lagi.
    await expect(undoCheckin(panitia, seminarId, t.id, new Date(Date.now() + 6 * 60_000))).rejects.toBeInstanceOf(
      UndoError,
    );
    const back = await undoCheckin(panitia, seminarId, t.id);
    expect(back?.status).toBe("aktif");
    expect(back?.checkedInById).toBeNull();
    // Host kapan saja (tiket yang dipindai host sehari lalu di seed).
    const old = await ticket("TBR-DEMO04");
    expect(old.status).toBe("hadir");
    await expect(undoCheckin(panitia, seminarId, old.id)).rejects.toBeInstanceOf(UndoError);
    expect((await undoCheckin(await user("host"), seminarId, old.id))?.status).toBe("aktif");
    const undone = await db.select().from(s.events).where(eq(s.events.name, "ticket.checkin_undone"));
    expect(undone.length).toBe(2);
  });

  it("penugasan berakhir otomatis saat seminar ditutup; host tetap bisa membuka", async () => {
    const panitia = await user("panitia");
    expect(await activeAssignments(panitia.id)).toHaveLength(1);
    await closeSeminar(seminarId);
    expect(await activeAssignments(panitia.id)).toHaveLength(0);
    expect(await staffAccess(panitia, "indahkan-lukamu")).toBeNull();
    expect(await staffAccess(await user("host"), "indahkan-lukamu")).not.toBeNull();
    // Baris penugasan tetap ada sebagai riwayat.
    const rows = await db.select().from(s.seminarStaff).where(eq(s.seminarStaff.userId, panitia.id));
    expect(rows).toHaveLength(1);
  });
});
