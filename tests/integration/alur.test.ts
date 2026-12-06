import { beforeAll, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import * as s from "@/db/schema";
import { resetDemo } from "@/features/demo/seed";
import { buildMockNotification } from "@/integrations/payments/mock";
import { handlePaymentNotification, NotificationError } from "@/features/pembayaran/handle-notification";
import { startCheckout, runDueJobs, manualOpen } from "@/features/kelas/service";
import { registerTicket, closeSeminar } from "@/features/tiket/service";
import { processScan } from "@/features/panitia/service";
import { processKhEvent } from "@/features/kelas/webhook";
import { khEventSchema } from "@/integrations/kursi-hikmah";
import { KH_MOCK_FAIL_SETTING } from "@/integrations/kursi-hikmah/mock";
import { setSetting } from "@/features/owner/admin";
import {
  expandLand,
  getGardenView,
  panenTerbaik,
  requestTaste,
  reviewWork,
  writeOutsideClass,
  GardenError,
  hostAssignWork,
  mentorReviewQueue,
  refreshSharedQueue,
  takeFromSharedQueue,
} from "@/features/kebun/service";
import { exportClass, exportSeminar } from "@/features/owner/ekspor";
import { terapkanPembagian } from "@/features/host/kelompok";
import {
  decideClass,
  saveReportNote,
  sendToPengampu,
  setMentorPick,
  setPengampuPick,
  mentorGroups,
} from "@/features/kurasi/service";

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
      answers: { pekerjaan: "Ekonomi, bisnis, dan keuangan", sumber: "YouTube", pernah_kajian: "Belum" },
      agreeHangus: true,
      sedekah: null,
      utm: { utm_source: "youtube" },
    });
    expect(r.kind).toBe("ticket");
    await expect(
      registerTicket({
        user: ahmad,
        seminarSlug: "indahkan-lukamu",
        answers: { pekerjaan: "Ekonomi, bisnis, dan keuangan", sumber: "YouTube", pernah_kajian: "Belum" },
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
        answers: { pekerjaan: "Ekonomi, bisnis, dan keuangan", sumber: "YouTube", pernah_kajian: "Belum" },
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
      answers: {
        pekerjaan: "Pendidikan (guru, dosen, pengajar)",
        sumber: "Instagram",
        pernah_kajian: "Kadang",
        pertanyaan: "Bagaimana memulai?",
      },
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
    // Kelompok diatur manual oleh host (keputusan #87): terbuka dulu tanpa kelompok, lalu host menempatkan.
    expect(e?.groupId).toBeNull();
    const sebelum = await db.select().from(s.channelMembers).where(eq(s.channelMembers.userId, ahmad.id));
    expect(sebelum.length).toBe(2); // forum + Meja mentor
    const [k1] = await db.select().from(s.groups).where(eq(s.groups.name, "Kelompok 1"));
    await terapkanPembagian(await user("host"), e!.classId, [{ enrollmentId: e!.id, groupId: k1!.id }]);
    const members = await db.select().from(s.channelMembers).where(eq(s.channelMembers.userId, ahmad.id));
    expect(members.length).toBe(4); // forum + Meja mentor + grup + DM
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

  it("webhook: ide hanya dicatat; karya → pohon menunggu; idempoten per id", async () => {
    const ahmad = await user("ahmad");
    const base = { occurredAt: new Date().toISOString(), thalibId: ahmad.thalibId, classSlug: "indahkan-lukamu" };
    const idea = khEventSchema.parse({
      ...base,
      id: "evt_ide_1",
      type: "idea.submitted",
      data: { ideaId: "i1", ayatRef: "QS Al-Alaq: 1", bidang: "pendidikan", text: "baca" },
    });
    expect((await processKhEvent(idea, idea)).status).toBe("processed");
    expect((await processKhEvent(idea, idea)).status).toBe("duplicate");
    expect((await getGardenView(ahmad.id, ahmad))!.trees).toHaveLength(0);

    const work = khEventSchema.parse({
      ...base,
      id: "evt_karya_1",
      type: "work.submitted",
      data: {
        workId: "w1",
        title: "Membaca",
        body: "ISI-RAHASIA-KARYA-AHMAD",
        ayatRef: "QS Al-Alaq: 1–5",
        bidang: "Pendidikan",
        methods: ["Tadabbur tematik", "tidak dikenal"],
      },
    });
    await processKhEvent(work, work);
    await processKhEvent(work, work);
    const g = (await getGardenView(ahmad.id, ahmad))!;
    expect(g.trees).toHaveLength(1);
    expect(g.trees[0]).toMatchObject({
      title: "Membaca",
      reviewStatus: "menunggu",
      award: "none",
      plotIndex: 0,
      methods: ["Tadabbur tematik"],
    });
    expect(g.trees[0]!.type.name).toBe("Kurma"); // pendidikan → kurma (tidak peka huruf besar)

    // Pengunjung belum melihat pohon yang menunggu diperiksa
    const faiz = await user("faiz");
    expect((await getGardenView(ahmad.id, faiz))!.trees).toHaveLength(0);
    await expect(requestTaste(faiz, g.trees[0]!.id)).rejects.toThrow();

    // Mentor kelompoknya memeriksa → tampil untuk pengunjung
    const [en] = await db.select().from(s.enrollments).where(eq(s.enrollments.userId, ahmad.id));
    const [grp] = await db.select().from(s.groups).where(eq(s.groups.id, en!.groupId!));
    const mentor = (await db.select().from(s.users).where(eq(s.users.id, grp!.mentorId)))[0]!;
    await expect(
      reviewWork(
        await user("mentor-yusuf").then((m) => (m.id === mentor.id ? user("mentor-zahra") : m)),
        g.trees[0]!.id,
      ),
    ).rejects.toThrow();
    await reviewWork(mentor, g.trees[0]!.id);
    expect((await getGardenView(ahmad.id, faiz))!.trees).toHaveLength(1);
  });

  it("tulis karya di luar kelas: hanya alumni; lahan penuh → perluas → karya tertunda tertanam", async () => {
    const host = await user("host");
    await expect(
      writeOutsideClass(host, { title: "x", body: "", ayatRef: "QS 1:1", bidang: "pendidikan", methods: [] }),
    ).rejects.toMatchObject({ code: "TIDAK_BOLEH" });

    const ahmad = await user("ahmad");
    const { work, plot } = await writeOutsideClass(ahmad, {
      title: "Di luar kelas",
      body: "isi",
      ayatRef: "QS 2:153",
      bidang: "akhlak",
      methods: [],
    });
    expect(work).toMatchObject({ source: "mandiri", reviewStatus: "menunggu", methods: ["Tadabbur tematik"] });
    expect(plot).toBe(1);

    // Faiz: 12 pohon, lahan penuh
    const faiz = await user("faiz");
    let g = (await getGardenView(faiz.id, faiz))!;
    expect(g.counts).toEqual({ pohon: 12, jenis: 6, emas: 1, perak: 2 });
    expect(g.full && g.canExpand).toBe(true);
    const err = await writeOutsideClass(faiz, {
      title: "Baru",
      body: "",
      ayatRef: "QS 1:1",
      bidang: "sains",
      methods: [],
    }).catch((e) => e);
    expect(err).toBeInstanceOf(GardenError);
    expect(err.code).toBe("LAHAN_PENUH");

    // Karya kelas saat lahan penuh tetap disimpan tanpa petak + notifikasi ajakan
    const base = { occurredAt: new Date().toISOString(), thalibId: faiz.thalibId, classSlug: "indahkan-lukamu" };
    const ev = khEventSchema.parse({
      ...base,
      id: "evt_faiz_penuh",
      type: "work.submitted",
      data: { workId: "wf2", title: "Karya saat penuh", body: "", ayatRef: "QS 94:5", bidang: "sains", methods: [] },
    });
    await processKhEvent(ev, ev);
    g = (await getGardenView(faiz.id, faiz))!;
    expect(g.pendingCount).toBe(1);
    const notes = await db.select().from(s.notifications).where(eq(s.notifications.userId, faiz.id));
    expect(notes.some((n) => n.title === "Lahanmu penuh")).toBe(true);

    const r = await expandLand(faiz);
    expect(r).toEqual({ cols: 5, grown: 1 });
    g = (await getGardenView(faiz.id, faiz))!;
    expect(g.cols).toBe(5);
    expect(g.pendingCount).toBe(0);
    expect(g.trees.find((t) => t.title === "Karya saat penuh")?.plotIndex).toBe(12);
    await expect(expandLand(faiz)).rejects.toThrow(); // belum penuh lagi
  });

  it("kurasi ditetapkan → buah emas & perak otomatis + Papan Siklus", async () => {
    const before = await panenTerbaik();
    expect(before?.golds).toHaveLength(5); // dari Siklus Perintis (seed)
    const hasan = await user("mentor-hasan");
    const groups = (await mentorGroups(hasan)).filter((x) => x.cls.slug === "indahkan-lukamu");
    for (const grp of groups) {
      for (const m of grp.members) await saveReportNote(hasan, m.enrollmentId, "Catatan uji");
      // Kirim ke pengampu hanya bila semua karya kelompok sudah diperiksa (keputusan #104, C4).
      const belum = grp.members.flatMap((m) => m.works).filter((x) => x.reviewStatus === "menunggu");
      if (belum.length) await expect(sendToPengampu(hasan, grp.group.id)).rejects.toThrow(/belum diperiksa/);
      for (const x of belum) await reviewWork(hasan, x.id);
      const w = grp.members.flatMap((m) => m.works).find((x) => !x.mentorPick)!;
      await setMentorPick(hasan, w.id, true);
      await sendToPengampu(hasan, grp.group.id);
    }
    const pengampu = await user("pengampu");
    const picked = await db
      .select({ id: s.curation.workId })
      .from(s.curation)
      .innerJoin(s.works, eq(s.works.id, s.curation.workId))
      .innerJoin(s.enrollments, eq(s.enrollments.id, s.works.enrollmentId))
      .innerJoin(s.classes, eq(s.classes.id, s.enrollments.classId))
      .where(and(eq(s.curation.mentorPick, true), eq(s.classes.slug, "indahkan-lukamu")));
    await setPengampuPick(pengampu, picked[0]!.id, true);
    const [cls] = await db.select().from(s.classes).where(eq(s.classes.slug, "indahkan-lukamu"));
    expect(cls?.phase).toBe("kurasi");
    await decideClass(pengampu, cls!.id);
    const [fase] = await db.select({ p: s.classes.phase }).from(s.classes).where(eq(s.classes.id, cls!.id));
    expect(fase?.p).toBe("panen");
    const [gold] = await db.select().from(s.works).where(eq(s.works.id, picked[0]!.id));
    expect(gold?.award).toBe("emas");
    const silver = await db.select().from(s.works).where(eq(s.works.id, picked[1]!.id));
    expect(silver[0]?.award).toBe("perak");
    const after = await panenTerbaik();
    expect(after?.cls.slug).toBe("indahkan-lukamu");
    expect(after?.golds.map((x) => x.id)).toEqual([picked[0]!.id]);
  });

  it("antrean karya mandiri: Untukku → 7 hari → antrean bersama → Ambil; host bisa memindahkan", async () => {
    const hasan = await user("mentor-hasan");
    const zahra = await user("mentor-zahra");
    const yusuf = await user("mentor-yusuf");
    const host = await user("host");

    // Seed: karya Rafi di "Untukku" Mentor Hasan; karya Bilal di antrean bersama.
    let q = await mentorReviewQueue(hasan);
    expect(q.untukku.map((x) => x.w.title)).toContain("Doa di Ujung Malam");
    expect(q.bersama.map((x) => x.w.title)).toContain("Pasar dan Amanah");
    // Mentor lain tidak bisa memeriksa karya yang bukan untuknya
    const rafiWork = q.untukku.find((x) => x.w.title === "Doa di Ujung Malam")!.w;
    await expect(reviewWork(zahra, rafiWork.id)).rejects.toThrow();

    // 7 hari tanpa diperiksa → antrean bersama
    await db
      .update(s.works)
      .set({ assignedAt: new Date(Date.now() - 8 * 86_400_000) })
      .where(eq(s.works.id, rafiWork.id));
    expect(await refreshSharedQueue()).toBeGreaterThanOrEqual(1);
    q = await mentorReviewQueue(hasan);
    expect(q.untukku.map((x) => x.w.id)).not.toContain(rafiWork.id);
    expect(q.bersama.map((x) => x.w.id)).toContain(rafiWork.id);

    // Mentor pertama yang mengambil menjadi pemeriksanya; yang kedua ditolak
    await takeFromSharedQueue(yusuf, rafiWork.id);
    await expect(takeFromSharedQueue(zahra, rafiWork.id)).rejects.toThrow();
    expect((await mentorReviewQueue(yusuf)).untukku.map((x) => x.w.id)).toContain(rafiWork.id);
    await reviewWork(yusuf, rafiWork.id);
    const [done] = await db.select().from(s.works).where(eq(s.works.id, rafiWork.id));
    expect(done).toMatchObject({ reviewStatus: "diperiksa", reviewedBy: yusuf.id, inSharedQueue: false });

    // Host memindahkan karya Bilal dari antrean bersama ke Mentor Hasan
    const bilalWork = (await mentorReviewQueue(hasan)).bersama.find((x) => x.w.title === "Pasar dan Amanah")!.w;
    await hostAssignWork(host, bilalWork.id, hasan.id);
    expect((await mentorReviewQueue(hasan)).untukku.map((x) => x.w.id)).toContain(bilalWork.id);
    await expect(hostAssignWork(host, bilalWork.id, host.id)).rejects.toThrow(); // bukan mentor

    // Mentor yang tidak aktif → karya baru langsung ke antrean bersama
    await db.update(s.users).set({ role: "petani" }).where(eq(s.users.id, zahra.id));
    const dimas = await user("dimas"); // kelompok 2 (Mentor Zahra)
    const { work } = await writeOutsideClass(dimas, {
      title: "Tanpa mentor aktif",
      body: "",
      ayatRef: "QS 2:2",
      bidang: "sains",
      methods: [],
    });
    expect(work).toMatchObject({ inSharedQueue: true, assignedMentorId: null });
    await db.update(s.users).set({ role: "mentor" }).where(eq(s.users.id, zahra.id));
  });

  it("ekspor CSV per seminar & per kelas: jawaban tiket, kegiatan, judul karya tanpa isi", async () => {
    const [sem] = await db.select().from(s.seminars).where(eq(s.seminars.slug, "indahkan-lukamu"));
    const seminarCsv = (await exportSeminar(sem!.id))!;
    expect(seminarCsv.filename).toBe("tabur-seminar-indahkan-lukamu.csv");
    expect(seminarCsv.csv).toContain("Tahu Tabur dari mana?");
    expect(seminarCsv.csv).toContain("Bagaimana memulai?");
    const [cls] = await db.select().from(s.classes).where(eq(s.classes.slug, "indahkan-lukamu"));
    const classCsv = (await exportClass(cls!.id))!;
    expect(classCsv.csv).toContain("Judul karya");
    expect(classCsv.csv).toContain("Membaca"); // judul karya Ahmad
    expect(classCsv.csv).not.toContain("ISI-RAHASIA-KARYA-AHMAD"); // isi karya tidak pernah diekspor
  });

  it("check-in lalu tutup seminar → tiket aktif lain hangus", async () => {
    const host = await user("host");
    const [t] = await db.select().from(s.tickets).where(eq(s.tickets.code, "TBR-DEMO01"));
    const [sem] = await db.select().from(s.seminars).where(eq(s.seminars.slug, "indahkan-lukamu"));
    expect((await processScan(host, sem!.id, { scanId: "alur-1", code: "tbr-demo01" })).result).toBe("masuk");
    expect((await processScan(host, sem!.id, { scanId: "alur-2", code: "TBR-DEMO01" })).result).toBe("sudah");
    const n = await closeSeminar(sem!.id);
    expect(n).toBeGreaterThan(0);
    const [after] = await db.select().from(s.tickets).where(eq(s.tickets.id, t!.id));
    expect(after?.status).toBe("hadir");
    const aktif = await db.select().from(s.tickets).where(eq(s.tickets.status, "aktif"));
    expect(aktif).toHaveLength(0);
  });
});
