import { beforeAll, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import * as s from "@/db/schema";
import { resetDemo } from "@/features/demo/seed";
import { buildMockNotification } from "@/integrations/payments/mock";
import { handlePaymentNotification, NotificationError } from "@/features/pembayaran/handle-notification";
import { startCheckout, runDueJobs, manualOpen } from "@/features/kelas/service";
import { registerTicket, closeSeminar, checkIn } from "@/features/tiket/service";
import { processKhEvent } from "@/features/kelas/webhook";
import { khEventSchema } from "@/integrations/kursi-hikmah";
import { KH_MOCK_FAIL_SETTING } from "@/integrations/kursi-hikmah/mock";
import { setSetting } from "@/features/owner/admin";
import { plantSeed, getGarden } from "@/features/kebun/service";

const noDb = process.env.TABUR_NO_TEST_DB === "1";
const user = async (username: string) => (await db.select().from(s.users).where(eq(s.users.username, username)))[0]!;
const kelasKey = "kunci-kelas-uji";
const tarahumKey = "kunci-tarahum-uji";

describe.skipIf(noDb)("alur utama (basis data uji)", () => {
  beforeAll(async () => {
    await resetDemo(db as never);
  });

  it("tiket tanpa sedekah terbit langsung; satu tiket per seminar", async () => {
    const ahmad = await user("ahmad");
    const r = await registerTicket({
      user: ahmad,
      seminarSlug: "indahkan-lukamu",
      answers: { pekerjaan: "Karyawan", sumber: "YouTube", pernah_kajian: "Belum" },
      agreeHangus: true,
      sedekah: null,
      utm: { utm_source: "youtube" },
    });
    expect(r.kind).toBe("ticket");
    await expect(
      registerTicket({
        user: ahmad,
        seminarSlug: "indahkan-lukamu",
        answers: { pekerjaan: "Karyawan", sumber: "YouTube", pernah_kajian: "Belum" },
        agreeHangus: true,
        sedekah: null,
        utm: {},
      }),
    ).rejects.toThrow();
  });

  it("isian wajib & pernyataan hangus divalidasi", async () => {
    const maryam = await user("maryam");
    await expect(
      registerTicket({
        user: maryam,
        seminarSlug: "indahkan-lukamu",
        answers: {},
        agreeHangus: true,
        sedekah: null,
        utm: {},
      }),
    ).rejects.toThrow(/wajib/);
    await expect(
      registerTicket({
        user: maryam,
        seminarSlug: "indahkan-lukamu",
        answers: { pekerjaan: "Karyawan", sumber: "YouTube", pernah_kajian: "Belum" },
        agreeHangus: false,
        sedekah: null,
        utm: {},
      }),
    ).rejects.toThrow();
  });

  it("tiket dengan sedekah terbit setelah notifikasi paid; invite_eligible", async () => {
    const maryam = await user("maryam");
    const r = await registerTicket({
      user: maryam,
      seminarSlug: "indahkan-lukamu",
      answers: { pekerjaan: "Guru/pendidik", sumber: "Instagram", pernah_kajian: "Pernah" },
      agreeHangus: true,
      sedekah: 50000,
      utm: {},
    });
    expect(r.kind).toBe("payment");
    const orderId = decodeURIComponent((r as { redirectUrl: string }).redirectUrl.split("/").pop()!);
    const [before] = await db.select().from(s.tickets).where(eq(s.tickets.userId, maryam.id));
    expect(before).toBeUndefined();

    const res = await handlePaymentNotification(buildMockNotification(orderId, 50000, "paid", tarahumKey));
    expect(res.duplicate).toBe(false);
    const [t] = await db.select().from(s.tickets).where(eq(s.tickets.userId, maryam.id));
    expect(t?.status).toBe("aktif");
    const [d] = await db.select().from(s.donations).where(eq(s.donations.orderId, orderId));
    expect(d).toMatchObject({ status: "paid", inviteEligible: true, ticketId: t!.id });

    // idempoten
    const again = await handlePaymentNotification(buildMockNotification(orderId, 50000, "paid", tarahumKey));
    expect(again.duplicate).toBe(true);
    const all = await db.select().from(s.tickets).where(eq(s.tickets.userId, maryam.id));
    expect(all).toHaveLength(1);
  });

  it("notifikasi dengan tanda tangan salah ditolak 401", async () => {
    const e = await handlePaymentNotification(buildMockNotification("SDK-DEMO-1", 25000, "paid", "kunci-palsu")).catch(
      (x) => x,
    );
    expect(e).toBeInstanceOf(NotificationError);
    expect((e as NotificationError).status).toBe(401);
  });

  it("checkout kelas → paid → enrollment terbuka + grup + kanal chat + notifikasi", async () => {
    const ahmad = await user("ahmad");
    await db.update(s.classes).set({ price: 150000 }).where(eq(s.classes.slug, "indahkan-lukamu"));
    await expect(
      startCheckout({ user: ahmad, slug: "indahkan-lukamu", agreeNoRefund: true, agreeAnalitik: false, utm: {} }),
    ).rejects.toThrow();
    const { orderId } = await startCheckout({
      user: ahmad,
      slug: "indahkan-lukamu",
      agreeNoRefund: true,
      agreeAnalitik: true,
      utm: { utm_source: "youtube" },
    });

    // nominal tidak cocok → 409
    const bad = await handlePaymentNotification(buildMockNotification(orderId, 1000, "paid", kelasKey)).catch((x) => x);
    expect((bad as NotificationError).status).toBe(409);

    await handlePaymentNotification(buildMockNotification(orderId, 150000, "paid", kelasKey));
    const [e] = await db.select().from(s.enrollments).where(eq(s.enrollments.userId, ahmad.id));
    expect(e?.status).toBe("terbuka");
    expect(e?.groupId).toBeTruthy();
    const members = await db.select().from(s.channelMembers).where(eq(s.channelMembers.userId, ahmad.id));
    expect(members.length).toBe(3); // forum + grup + DM
    const notes = await db.select().from(s.notifications).where(eq(s.notifications.userId, ahmad.id));
    expect(notes.some((n) => n.title === "Kelas sudah terbuka")).toBe(true);
    const consents = await db.select().from(s.consents).where(eq(s.consents.userId, ahmad.id));
    expect(consents.map((c) => c.type).sort()).toEqual(["analitik_program", "no_refund"]);
    const paid = await db
      .select()
      .from(s.events)
      .where(and(eq(s.events.name, "class.paid"), eq(s.events.userId, ahmad.id)));
    expect(paid[0]?.props).toMatchObject({ punyaTiket: true, utm: { utm_source: "youtube" } });
  });

  it("Kursi Hikmah gagal → antrean coba ulang → buka akses manual", async () => {
    const maryam = await user("maryam");
    await setSetting(KH_MOCK_FAIL_SETTING, true);
    const { orderId } = await startCheckout({
      user: maryam,
      slug: "indahkan-lukamu",
      agreeNoRefund: true,
      agreeAnalitik: true,
      utm: {},
    });
    await handlePaymentNotification(buildMockNotification(orderId, 150000, "paid", kelasKey));
    const [e] = await db.select().from(s.enrollments).where(eq(s.enrollments.userId, maryam.id));
    expect(e?.status).toBe("menunggu_kh");
    const jobs = await db.select().from(s.jobs);
    expect(jobs).toHaveLength(1);
    await runDueJobs(true);
    expect((await db.select().from(s.jobs))[0]?.attempts).toBe(2);

    const host = await user("host");
    await manualOpen(e!.id, host.id);
    const [after] = await db.select().from(s.enrollments).where(eq(s.enrollments.id, e!.id));
    expect(after?.status).toBe("terbuka");
    expect((await db.select().from(s.jobs))[0]?.doneAt).toBeTruthy();
    await setSetting(KH_MOCK_FAIL_SETTING, false);
  });

  it("webhook: ide → benih, tanam, karya → buah; idempoten per id", async () => {
    const ahmad = await user("ahmad");
    const base = { occurredAt: new Date().toISOString(), thalibId: ahmad.thalibId, classSlug: "indahkan-lukamu" };
    const idea = khEventSchema.parse({
      ...base,
      id: "evt_ide_1",
      type: "idea.submitted",
      data: { ideaId: "i1", ayatRef: "QS Al-Alaq: 1", bidang: "Pendidikan", text: "baca" },
    });
    expect((await processKhEvent(idea, idea)).status).toBe("processed");
    expect((await processKhEvent(idea, idea)).status).toBe("duplicate");

    let g = (await getGarden(ahmad.id))!;
    expect(g.pocket).toHaveLength(1);
    expect(g.pocket[0]!.type.name).toBe("Kurma"); // pendidikan → kurma (bidang tidak peka huruf besar)

    await plantSeed(ahmad, g.pocket[0]!.id, 3);
    await expect(plantSeed(ahmad, g.pocket[0]!.id, 4)).rejects.toThrow();

    const work = khEventSchema.parse({
      ...base,
      id: "evt_karya_1",
      type: "work.submitted",
      data: { workId: "w1", title: "Membaca", body: "isi" },
    });
    await processKhEvent(work, work);
    g = (await getGarden(ahmad.id))!;
    expect(g.plants[0]).toMatchObject({ stage: "berbuah", plotIndex: 3 });
    expect(g.plants[0]!.fruits.map((f) => f.title)).toEqual(["Membaca"]);
    const raw = await db.select().from(s.integrationEvents).where(eq(s.integrationEvents.externalId, "evt_karya_1"));
    expect(raw[0]?.processedAt).toBeTruthy();
  });

  it("check-in lalu tutup seminar → tiket aktif lain hangus", async () => {
    const host = await user("host");
    const [t] = await db.select().from(s.tickets).where(eq(s.tickets.code, "TBR-DEMO01"));
    await checkIn("tbr-demo01", host.id);
    await expect(checkIn("TBR-DEMO01", host.id)).rejects.toThrow();
    const [sem] = await db.select().from(s.seminars).where(eq(s.seminars.slug, "indahkan-lukamu"));
    const n = await closeSeminar(sem!.id);
    expect(n).toBeGreaterThan(0);
    const [after] = await db.select().from(s.tickets).where(eq(s.tickets.id, t!.id));
    expect(after?.status).toBe("hadir");
    const aktif = await db.select().from(s.tickets).where(eq(s.tickets.status, "aktif"));
    expect(aktif).toHaveLength(0);
  });
});
