/**
 * Data demo (SPEC §14). Semua nama fiktif; angka, harga, dan tanggal ditandai contoh.
 * Dipakai oleh `pnpm db:seed` dan tombol "Reset data demo" (owner).
 */
import { eq, sql } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as s from "@/db/schema";
import { kebun } from "@/config/kebun";
import { BIDANG_PEKERJAAN, ISIAN_STANDAR } from "@/config/isian-tiket";
import { DEMO_ACCOUNTS } from "@/integrations/thalib/demo-accounts";

/** Bisa klien runtime (node-postgres) maupun skrip seed/build (postgres-js). */
type DB = PgDatabase<PgQueryResultHKT, typeof s>;

export const SEED_TYPES: Omit<typeof s.seedTypes.$inferInsert, "id">[] = [
  { bidang: "pendidikan", name: "Kurma", shape: "palm", leafColor: "#5f9a34", fruitColor: "#9a5320" },
  { bidang: "ekonomi", name: "Anggur", shape: "vine", leafColor: "#4f9a3e", fruitColor: "#6b3fa0" },
  { bidang: "politik", name: "Bidara", shape: "round", leafColor: "#6a9c3c", fruitColor: "#c9a227" },
  { bidang: "keluarga", name: "Delima", shape: "round", leafColor: "#3f8f3a", fruitColor: "#d6323f" },
  { bidang: "sosial", name: "Pisang", shape: "palm", leafColor: "#7cbf4a", fruitColor: "#f2d03b" },
  { bidang: "psikologi", name: "Labu", shape: "ground", leafColor: "#5aa443", fruitColor: "#ee8a2a" },
  { bidang: "kesehatan", name: "Habbatussauda", shape: "ground", leafColor: "#6fae52", fruitColor: "#2b2b2b" },
  { bidang: "sejarah", name: "Tin", shape: "round", leafColor: "#4b8f45", fruitColor: "#7a3b5c" },
  { bidang: "geografi", name: "Zaitun", shape: "round", leafColor: "#7d9a5a", fruitColor: "#5b6b2a" },
  { bidang: "sains", name: "Biji sawi", shape: "ground", leafColor: "#86c35a", fruitColor: "#e8c547" },
  { bidang: "akhlak", name: "Utrujjah", shape: "round", leafColor: "#4f9a3e", fruitColor: "#f0a830" },
  { bidang: "komunikasi", name: "Pohon yang baik", shape: "round", leafColor: "#3f9a3a", fruitColor: "#e0573a" },
].map((x) => ({ ...x, status: "draf" as const, shape: x.shape as "round" | "palm" | "ground" | "vine" }));

/** Isian tiket standar; sumbernya di src/config/isian-tiket.ts. */
export const TICKET_FIELDS: s.TicketField[] = ISIAN_STANDAR;

const IDEAS: { ayat: string; bidang: string; teks: string }[] = [
  { ayat: "QS Al-Insyirah: 5–6 (contoh)", bidang: "psikologi", teks: "Kesulitan selalu ditemani kemudahan." },
  { ayat: "QS Luqman: 13 (contoh)", bidang: "keluarga", teks: "Nasihat ayah kepada anaknya." },
  { ayat: "QS Al-Alaq: 1–5 (contoh)", bidang: "pendidikan", teks: "Perintah pertama adalah membaca." },
  { ayat: "QS Al-Baqarah: 153 (contoh)", bidang: "akhlak", teks: "Sabar dan shalat sebagai penolong." },
  { ayat: "QS Ibrahim: 24 (contoh)", bidang: "komunikasi", teks: "Kalimat yang baik seperti pohon yang baik." },
  { ayat: "QS Yusuf: 87 (contoh)", bidang: "sejarah", teks: "Jangan berputus asa dari rahmat Allah." },
];

const WORKS: { title: string; body: string }[] = [
  {
    title: "Luka yang Mengajari Sabar",
    body: "Ada luka yang tidak segera sembuh. Tetapi dari luka itu aku belajar bahwa sabar bukan diam, melainkan terus berjalan sambil berharap. (contoh karya)",
  },
  {
    title: "Yang Patah Tumbuh Lagi",
    body: "Ranting yang patah\nmasih menyimpan tunas\ndi bawah kulitnya yang retak\n(contoh puisi)",
  },
  {
    title: "Sumur yang Tak Pernah Kering",
    body: "Nenek selalu menimba air dari sumur yang sama selama empat puluh tahun. Katanya, sumur itu seperti doa. (contoh cerpen)",
  },
  {
    title: "Catatan Tadabbur di Kereta",
    body: "Di kereta pagi, aku membaca satu ayat berulang-ulang. Orang-orang bergegas, tetapi ayat itu membuatku berhenti. (contoh esai)",
  },
  {
    title: "Hujan yang Datang Pelan",
    body: "Hujan tidak pernah tergesa-gesa,\ntetapi ia selalu sampai.\n(contoh puisi)",
  },
  {
    title: "Ayah dan Nasihat Pertama",
    body: "Ayah jarang bicara. Tetapi satu kalimatnya tentang syukur masih kuingat sampai hari ini. (contoh esai)",
  },
  {
    title: "Membaca Sebelum Memahami",
    body: "Iqra bukan sekadar membaca huruf. Ia ajakan untuk melihat dunia dengan mata yang baru. (contoh esai)",
  },
  {
    title: "Pohon di Depan Madrasah",
    body: "Pohon itu ditanam guru kami dua puluh tahun lalu. Kini kami berteduh di bawahnya setiap istirahat. (contoh cerpen)",
  },
];

export async function truncateAll(db: DB) {
  await db.execute(sql`TRUNCATE TABLE
    events, jobs, app_settings, preorders, products, amal_transactions, amal_programs, notifications, push_subscriptions,
    message_reports, messages, channel_members, channels, publications, report_notes, class_curation,
    group_curation, curation, taste_requests, works, gardens, methods, seed_types, class_activity, integration_events,
    live_question_votes, live_questions, class_phase_log, enrollments, groups, orders, classes, donations, checkin_scans, seminar_staff, tickets, seminars, consents, users
    RESTART IDENTITY CASCADE`);
}

const daysAgo = (d: number, h = 0) => new Date(Date.now() - d * 86400_000 - h * 3600_000);

/** Naikkan bila isi seed berubah: staging otomatis diisi ulang saat build (src/db/prepare.ts). */
export const DEMO_SEED_VERSION = "2026-12-06-kurasi";
export const DEMO_SEED_SETTING = "demo_seed_version";

/** Kebun Faiz (SPEC §14): 12 pohon dari 6 jenis, 1 emas, 2 perak, 1 menunggu → lahan penuh. */
const FAIZ_TREES: {
  bidang: string;
  title: string;
  from: "perintis" | "mandiri" | "kelas";
  award?: "emas" | "perak";
}[] = [
  { bidang: "pendidikan", title: "Guru yang Sabar Menunggu", from: "perintis" },
  { bidang: "keluarga", title: "Luka yang Mengajari Sabar", from: "perintis", award: "emas" },
  { bidang: "ekonomi", title: "Rezeki yang Tidak Tertukar", from: "perintis" },
  { bidang: "geografi", title: "Arah Pulang", from: "perintis", award: "perak" },
  { bidang: "psikologi", title: "Yang Patah Tumbuh Lagi", from: "mandiri" },
  { bidang: "sejarah", title: "Catatan Tadabbur di Kereta", from: "kelas" },
  { bidang: "pendidikan", title: "Belajar dari Pohon Kurma", from: "perintis", award: "perak" },
  { bidang: "keluarga", title: "Rumah yang Saling Memberi Ruang", from: "mandiri" },
  { bidang: "ekonomi", title: "Cukup Itu Kaya", from: "mandiri" },
  { bidang: "geografi", title: "Cahaya yang Tidak di Timur", from: "mandiri" },
  { bidang: "sejarah", title: "Bangkit Setelah Jatuh", from: "mandiri" },
  { bidang: "psikologi", title: "Naungan Setelah Gelap", from: "mandiri" },
];

/** Catatan rapor contoh untuk Siklus Perintis (bergiliran). */
const CATATAN_PERINTIS = [
  "Ayat dihubungkan dengan pengalaman sendiri secara jujur. Lanjutkan kebiasaan menulis pekanan. (contoh catatan)",
  "Pemahaman ayat sudah kuat. Bagian penutup bisa lebih tegas mengajak pembaca beramal. (contoh catatan)",
  "Tulisan runtut dan mudah diikuti. Coba tambahkan rujukan tafsir di karya berikutnya. (contoh catatan)",
];

/** Emas lain di Siklus Perintis supaya Papan Siklus berisi 5 karya. */
const PERINTIS_EMAS: { username: string; bidang: string; title: string }[] = [
  { username: "nadia", bidang: "akhlak", title: "Sabar yang Indah" },
  { username: "dimas", bidang: "pendidikan", title: "Iqra di Pagi Hari" },
  { username: "umar", bidang: "komunikasi", title: "Kalimat yang Baik" },
  { username: "laila", bidang: "keluarga", title: "Pesan Luqman untuk Anakku" },
];

export async function seedDemo(db: DB) {
  // ── Pengguna ──
  const userRows = await db
    .insert(s.users)
    .values(
      DEMO_ACCOUNTS.map((a) => ({
        thalibId: a.thalibId,
        name: a.name,
        email: a.email,
        phone: a.phone ?? null,
        gender: a.gender ?? null,
        birthDate: a.birthDate ?? null,
        city: a.city ?? null,
        username: a.username,
        role: a.role,
        isDemo: true,
      })),
    )
    .returning();
  const U = (username: string) => userRows.find((u) => u.username === username)!;
  const mentors = [U("mentor-hasan"), U("mentor-zahra"), U("mentor-yusuf")];
  const host = U("host");

  // ── Jenis benih (draf) ──
  const types = await db.insert(s.seedTypes).values(SEED_TYPES).returning();
  const T = (bidang: string) => types.find((t) => t.bidang === bidang)!;

  // ── Seminar ──
  const [seminar] = await db
    .insert(s.seminars)
    .values({
      slug: "indahkan-lukamu",
      title: "Indahkan Lukamu",
      theme: "Tadabbur tentang luka, sabar, dan harapan",
      description: "Seminar offline gratis bersama Ustadz Budi Ashari. Pembuka Siklus Panen 1 sebelum kelas tadabbur.",
      speaker: "Ustadz Budi Ashari",
      startsAt: null,
      venue: null,
      capacity: 500,
      status: "buka",
      ticketFields: TICKET_FIELDS,
      rundown: [
        { waktu: "08.00", acara: "Registrasi dan check-in (contoh)" },
        { waktu: "08.30", acara: "Bedah tema bersama Ustadz Budi Ashari (contoh)" },
        { waktu: "10.00", acara: "Penampilan karya siklus sebelumnya (contoh)" },
        { waktu: "10.30", acara: "Bersama Tarahum (contoh)" },
        { waktu: "10.45", acara: "Dialektika dan tanya jawab (contoh)" },
        { waktu: "11.45", acara: "Pembukaan kelas Siklus Panen (contoh)" },
      ],
    })
    .returning();

  // ── Panitia seminar contoh (SPEC §6.1a) ──
  for (const a of DEMO_ACCOUNTS.filter((x) => x.panitia)) {
    await db.insert(s.seminarStaff).values({ seminarId: seminar!.id, userId: U(a.username).id, addedBy: U("host").id });
  }

  // ── Kelas ──
  const [cls] = await db
    .insert(s.classes)
    .values({
      slug: "indahkan-lukamu",
      title: "Indahkan Lukamu",
      cycleNo: 1,
      theme: "Siklus Panen 1",
      description:
        "Kelas tadabbur tematik sekitar 8 pekan. Simak kajian, pilih ayat yang menjadi benih, lalu rawat dengan menulis sampai berbuah karya.",
      price: 350_000,
      priceIsExample: true,
      khCourseRef: "tabur-siklus-1",
      status: "buka",
      mentorCapacity: 50,
      // Kelas contoh sedang di Fase 5 · Kurasi (keputusan #104); host bisa mundur ke Menulis untuk mencoba.
      phase: "kurasi",
      phaseStartedAt: daysAgo(2),
    })
    .returning();
  const riwayatFase = [
    ["persiapan", "perkenalan", 30],
    ["perkenalan", "materi", 28],
    ["materi", "live", 15],
    ["live", "ide", 14],
    ["ide", "menulis", 7],
    ["menulis", "kurasi", 2],
  ] as const;
  await db.insert(s.classPhaseLog).values(
    riwayatFase.map(([from, to, back]) => ({
      classId: cls!.id,
      from,
      to,
      backward: false,
      actorId: host.id,
      createdAt: daysAgo(back),
    })),
  );

  await db.update(s.seminars).set({ classId: cls!.id }).where(eq(s.seminars.id, seminar!.id));

  const groupRows = await db
    .insert(s.groups)
    .values(
      mentors.map((m, i) => ({
        classId: cls!.id,
        mentorId: m.id,
        name: `Kelompok ${i + 1}`,
        // Contoh bidang fokus untuk usulan pembagian (keputusan #87).
        focus: i === 0 ? BIDANG_PEKERJAAN[0] : null,
      })),
    )
    .returning();

  // ── Kanal chat ──
  const [forum] = await db
    .insert(s.channels)
    .values({ kind: "forum", name: "forum-umum", classId: cls!.id })
    .returning();
  const [meja] = await db
    .insert(s.channels)
    .values({ kind: "meja", name: "meja-mentor", classId: cls!.id })
    .returning();
  const groupChannels = await db
    .insert(s.channels)
    .values(
      groupRows.map((g, i) => ({
        kind: "group" as const,
        name: `grup-mentor-${i + 1}`,
        classId: cls!.id,
        groupId: g.id,
      })),
    )
    .returning();
  await db
    .insert(s.channelMembers)
    .values([
      ...mentors.map((m) => ({ channelId: forum!.id, userId: m.id, role: "mentor" })),
      ...mentors.map((m) => ({ channelId: meja!.id, userId: m.id, role: "mentor" })),
      ...groupChannels.map((c, i) => ({ channelId: c.id, userId: mentors[i]!.id, role: "pemilik" })),
      { channelId: forum!.id, userId: host.id, role: "host" },
    ]);

  // ── Cara tanam ──
  // TODO(produser): cara tanam selain "Tadabbur tematik" menunggu Ustadz Budi.
  const CARA_TANAM = "Tadabbur tematik";
  await db.insert(s.methods).values({ name: CARA_TANAM, status: "final", sortOrder: 0 });

  // Petak berikutnya per pengguna (urutan per kolom, lihat features/kebun/rules.ts)
  const plotCounter = new Map<string, number>();
  const nextPlot = (userId: string) => {
    const n = plotCounter.get(userId) ?? 0;
    plotCounter.set(userId, n + 1);
    return n;
  };

  // ── Petani: tiket, sedekah, enrollment, ide, karya ──
  const petani = DEMO_ACCOUNTS.filter((a) => a.group !== undefined);
  const sumberList = ["Instagram", "YouTube", "Teman", "Komunitas", "Instagram"];
  const pertanyaanContoh = [
    "Bagaimana cara menjaga semangat tadabbur saat sibuk bekerja? (contoh)",
    "Apakah luka batin bisa menjadi jalan mendekat kepada Allah? (contoh)",
    "",
  ];
  let workIdx = 0;
  const allWorks: { id: string; group: number }[] = [];
  const enrollmentByUser = new Map<string, string>();

  for (const [i, a] of petani.entries()) {
    const u = U(a.username);
    const g = groupRows[a.group!]!;
    const gc = groupChannels[a.group!]!;
    const answers: Record<string, string> = {
      sumber: sumberList[i % sumberList.length]!,
      pernah_kajian: ["Belum", "Kadang", "Rutin"][i % 3]!,
      pekerjaan: BIDANG_PEKERJAAN[[0, 7, 2, 3, 1, 5][i % 6]!]!,
    };
    if (pertanyaanContoh[i % 3]) answers.pertanyaan = pertanyaanContoh[i % 3]!;
    if (i === 2) answers.kebutuhan_khusus = "Membawa anak";
    if (i === 7) {
      answers.kebutuhan_khusus = "Kursi roda, Lainnya";
      answers.kebutuhan_khusus_lainnya = "Butuh kursi dekat pintu (contoh)";
    }
    for (const key of Object.keys(answers)) if (!answers[key]) delete answers[key];

    const [ticket] = await db
      .insert(s.tickets)
      .values({
        seminarId: seminar!.id,
        userId: u.id,
        code: `TBR-DEMO${String(i + 1).padStart(2, "0")}`,
        // Laman panitia: sebagian aktif (hijau), tiap ke-4 sudah hadir (kuning), TBR-DEMO11 hangus (merah).
        status: i % 4 === 3 ? "hadir" : i === 10 ? "hangus" : "aktif",
        answers,
        agreeHangus: true,
        checkedInAt: i % 4 === 3 ? daysAgo(1) : null,
        checkedInBy: i % 4 === 3 ? U("host").id : null,
        createdAt: daysAgo(20 - i),
      })
      .returning();
    await db.insert(s.events).values({
      name: "ticket.created",
      userId: u.id,
      props: { seminarId: seminar!.id, sumber: answers.sumber, pernahKajian: answers.pernah_kajian, utm: {} },
      occurredAt: daysAgo(20 - i),
    });
    if (ticket!.status === "hadir") {
      await db.insert(s.events).values({
        name: "ticket.checked_in",
        userId: u.id,
        props: { seminarId: seminar!.id, staffId: U("host").id },
        occurredAt: daysAgo(1),
      });
      await db.insert(s.events).values({
        name: "survey.submitted",
        userId: u.id,
        props: { seminarId: seminar!.id, skor: 4 + (i % 2) },
        occurredAt: daysAgo(1),
      });
    }

    if (i % 3 === 0) {
      const amount = [25_000, 50_000, 100_000][i % 3]!;
      await db.insert(s.donations).values({
        userId: u.id,
        ticketId: ticket!.id,
        seminarId: seminar!.id,
        kind: "sedekah_tiket",
        amount,
        akadText: "Sedekah ini untuk menunjang kebutuhan pendidikan di Madrasah Al-Fatih, disalurkan melalui Tarahum.",
        orderId: `SDK-DEMO-${i + 1}`,
        status: "paid",
        inviteEligible: true,
        paidAt: daysAgo(19 - i),
      });
      await db.insert(s.events).values({
        name: "donation.paid",
        userId: u.id,
        props: { amount, ticketId: ticket!.id },
        occurredAt: daysAgo(19 - i),
      });
    }

    const oid = `KLS-DEMO-${i + 1}`;
    const utm: Record<string, string> = i % 4 === 1 ? { utm_source: "youtube", utm_campaign: "siklus-1" } : {};
    await db.insert(s.orders).values({
      classId: cls!.id,
      userId: u.id,
      orderId: oid,
      amount: 350_000,
      status: "paid",
      utm,
      paidAt: daysAgo(15 - i / 2),
    });
    await db.insert(s.consents).values([
      { userId: u.id, type: "no_refund", contextId: cls!.id },
      { userId: u.id, type: "analitik_program", contextId: cls!.id },
    ]);
    await db.insert(s.events).values([
      {
        name: "class.checkout_started",
        userId: u.id,
        props: { classId: cls!.id, amount: 350_000, utm, punyaTiket: true, hadirSeminar: false },
        occurredAt: daysAgo(15 - i / 2),
      },
      {
        name: "class.paid",
        userId: u.id,
        props: { classId: cls!.id, amount: 350_000, utm, punyaTiket: true, hadirSeminar: false },
        occurredAt: daysAgo(15 - i / 2),
      },
      {
        name: "enrollment.opened",
        userId: u.id,
        props: { classId: cls!.id, groupId: g.id, via: "kursi-hikmah" },
        occurredAt: daysAgo(15 - i / 2),
      },
    ]);
    const [en] = await db
      .insert(s.enrollments)
      .values({
        classId: cls!.id,
        userId: u.id,
        groupId: g.id,
        orderId: oid,
        status: "terbuka",
        khEnrollmentId: `kh_demo_${a.username}`,
        classUrl: `/demo/kursi-hikmah/${cls!.slug}`,
        stage: i % 2 === 0 ? "Pekan 5: Merawat" : "Pekan 3: Memilih benih",
        lastVideo: { videoId: "v3", percent: 40 + ((i * 13) % 60), at: daysAgo(1).toISOString() },
      })
      .returning();
    enrollmentByUser.set(u.id, en!.id);

    // DM petani ↔ mentor
    const [dm] = await db
      .insert(s.channels)
      .values({ kind: "dm", name: u.name, classId: cls!.id, groupId: g.id })
      .returning();
    await db.insert(s.channelMembers).values([
      { channelId: forum!.id, userId: u.id },
      { channelId: meja!.id, userId: u.id },
      { channelId: gc.id, userId: u.id },
      { channelId: dm!.id, userId: u.id },
      { channelId: dm!.id, userId: g.mentorId, role: "mentor" },
    ]);
    if (i % 4 === 0) {
      await db.insert(s.messages).values({
        channelId: dm!.id,
        userId: g.mentorId,
        body: "Kalau ada yang ingin ditanyakan tentang karyamu, tulis di sini ya.",
        createdAt: daysAgo(3),
      });
    }

    // Kegiatan belajar
    await db.insert(s.classActivity).values([
      { enrollmentId: en!.id, type: "video.progress", data: { videoId: "v1", percent: 100 }, occurredAt: daysAgo(12) },
      { enrollmentId: en!.id, type: "live.attended", data: { sessionId: "live-1" }, occurredAt: daysAgo(10) },
    ]);
    await db.insert(s.events).values([
      {
        name: "video.progress",
        userId: u.id,
        props: { classId: cls!.id, videoId: "v1", percent: 100 },
        occurredAt: daysAgo(12),
      },
      {
        name: "live.attended",
        userId: u.id,
        props: { classId: cls!.id, sessionId: "live-1" },
        occurredAt: daysAgo(10),
      },
    ]);

    // Tahap ide tercatat (benih baru tumbuh menjadi pohon saat karya dikumpulkan)
    const idea = IDEAS[i % IDEAS.length]!;
    await db.insert(s.classActivity).values({
      enrollmentId: en!.id,
      type: "idea.submitted",
      data: { ideaId: `idea_demo_${a.username}`, ayatRef: idea.ayat, bidang: idea.bidang, text: idea.teks },
      occurredAt: daysAgo(9),
    });
    await db.insert(s.events).values({
      name: "idea.submitted",
      userId: u.id,
      props: { classId: cls!.id, bidang: idea.bidang },
      occurredAt: daysAgo(9),
    });

    // Karya kelas: sebagian besar petani sudah mengumpulkan (Faiz: lihat kebun Faiz di bawah)
    if (a.username !== "faiz" && i % 6 !== 5) {
      const wk = WORKS[workIdx++ % WORKS.length]!;
      const [w] = await db
        .insert(s.works)
        .values({
          enrollmentId: en!.id,
          userId: u.id,
          source: "kelas",
          externalId: `work_demo_${a.username}`,
          title: wk.title,
          body: wk.body,
          ayatRef: idea.ayat,
          seedTypeId: T(idea.bidang).id,
          methods: [CARA_TANAM],
          // Kelompok 2 & 3 sudah dikirim → sudah diperiksa mentor
          reviewStatus: a.group! > 0 ? "diperiksa" : "menunggu",
          reviewedBy: a.group! > 0 ? g.mentorId : null,
          reviewedAt: a.group! > 0 ? daysAgo(2) : null,
          plotIndex: nextPlot(u.id),
          submittedAt: daysAgo(4, i),
        })
        .returning();
      await db.insert(s.curation).values({ workId: w!.id });
      await db.insert(s.classActivity).values({
        enrollmentId: en!.id,
        type: "work.submitted",
        data: { workId: `work_demo_${a.username}`, title: wk.title },
        occurredAt: daysAgo(4, i),
      });
      await db.insert(s.events).values([
        {
          name: "work.submitted",
          userId: u.id,
          props: { classId: cls!.id, workId: w!.id, source: "kelas" },
          occurredAt: daysAgo(4, i),
        },
        {
          name: "garden.tree_grown",
          userId: u.id,
          props: { source: "kelas", jenis: T(idea.bidang).name },
          occurredAt: daysAgo(4, i),
        },
      ]);
      allWorks.push({ id: w!.id, group: a.group! });
    }
  }

  // ── Kurasi: kelompok 2 & 3 sudah dikirim, kelompok 1 masih berjalan ──
  await db.insert(s.classCuration).values({ classId: cls!.id, status: "berjalan" });
  for (const [gi, g] of groupRows.entries()) {
    const sent = gi > 0;
    await db
      .insert(s.groupCuration)
      .values({ groupId: g.id, status: sent ? "dikirim_mentor" : "berjalan", sentAt: sent ? daysAgo(1) : null });
    const members = petani.filter((a) => a.group === gi);
    for (const [mi, a] of members.entries()) {
      // Kelompok 1: dua petani belum punya catatan → mentor harus melengkapi dulu
      if (!sent && mi >= 2) continue;
      await db.insert(s.reportNotes).values({
        enrollmentId: enrollmentByUser.get(U(a.username).id)!,
        mentorId: g.mentorId,
        note: "Ayat dipahami dengan baik. Alur tulisan bisa lebih ringkas. (contoh catatan)",
      });
    }
    const groupWorks = allWorks.filter((w) => w.group === gi);
    for (const w of groupWorks.slice(0, sent ? 2 : 1)) {
      await db
        .update(s.curation)
        .set({ mentorPick: true })
        .where(sql`${s.curation.workId} = ${w.id}`);
      await db
        .update(s.works)
        .set({ reviewStatus: "diperiksa", reviewedBy: g.mentorId, reviewedAt: daysAgo(1) })
        .where(sql`${s.works.id} = ${w.id}`);
      await db
        .insert(s.events)
        .values({ name: "work.mentor_picked", userId: g.mentorId, props: { workId: w.id, groupId: g.id } });
    }
  }

  // ── Pertanyaan Live (keputusan #109): sesi live sudah lewat → ruang ditutup, sebagian dibahas ──
  await db
    .update(s.classes)
    .set({ liveQuestionsClosedAt: daysAgo(14) })
    .where(eq(s.classes.id, cls!.id));
  const liveContoh = [
    {
      by: 1,
      teks: "Bagaimana menjaga tadabbur tetap hidup saat sedang sibuk bekerja? (contoh)",
      ikut: 7,
      dibahas: true,
    },
    { by: 2, teks: "Apakah boleh mentadabburi ayat tanpa membaca tafsir lebih dulu? (contoh)", ikut: 5, dibahas: true },
    {
      by: 3,
      teks: "Bagaimana sikap kita kepada orang yang pernah menyakiti, menurut ayat-ayat sabar? (contoh)",
      ikut: 4,
      dibahas: true,
    },
    { by: 4, teks: "Bagaimana mengajak anak ikut mentadabburi Al-Qur'an? (contoh)", ikut: 2, dibahas: false },
  ];
  for (const q of liveContoh) {
    const penanya = U(petani[q.by]!.username);
    const [row] = await db
      .insert(s.liveQuestions)
      .values({
        classId: cls!.id,
        userId: penanya.id,
        body: q.teks,
        status: q.dibahas ? "dibahas" : "aktif",
        handledBy: q.dibahas ? host.id : null,
        handledAt: q.dibahas ? daysAgo(14) : null,
        createdAt: daysAgo(15),
      })
      .returning();
    const pemberi = petani.filter((_, i) => i !== q.by).slice(0, q.ikut);
    if (pemberi.length)
      await db
        .insert(s.liveQuestionVotes)
        .values(pemberi.map((a) => ({ questionId: row!.id, userId: U(a.username).id })));
  }

  // ── Siklus Perintis (contoh, sudah ditetapkan) → buah emas/perak & Papan Siklus ──
  const pengampu = U("pengampu");
  const [perintis] = await db
    .insert(s.classes)
    .values({
      slug: "siklus-perintis",
      title: "Siklus Perintis (contoh)",
      cycleNo: 0,
      theme: "Kelas uji coba sebelum Siklus Panen 1",
      price: null,
      priceIsExample: false,
      status: "selesai",
      phase: "panen",
      phaseStartedAt: daysAgo(40),
    })
    .returning();
  const [gPerintis] = await db
    .insert(s.groups)
    .values({ classId: perintis!.id, mentorId: mentors[0]!.id, name: "Kelompok Perintis" })
    .returning();
  await db.insert(s.groupCuration).values({ groupId: gPerintis!.id, status: "dikirim_mentor", sentAt: daysAgo(45) });
  await db.insert(s.classCuration).values({ classId: perintis!.id, status: "ditetapkan", decidedAt: daysAgo(40) });
  const perintisEnrollment = new Map<string, string>();
  const enrollPerintis = async (userId: string) => {
    let id = perintisEnrollment.get(userId);
    if (!id) {
      const [e] = await db
        .insert(s.enrollments)
        .values({
          classId: perintis!.id,
          userId,
          groupId: gPerintis!.id,
          status: "terbuka",
          khEnrollmentId: `kh_perintis_${userId.slice(0, 8)}`,
          stage: "Pekan 8: Panen",
        })
        .returning();
      id = e!.id;
      perintisEnrollment.set(userId, id);
      // Rapor Perintis sudah terbit, jadi catatan mentor wajib ada (evaluasi B6).
      await db.insert(s.reportNotes).values({
        enrollmentId: id,
        mentorId: mentors[0]!.id,
        note: CATATAN_PERINTIS[perintisEnrollment.size % CATATAN_PERINTIS.length]!,
      });
    }
    return id;
  };
  const addPerintisWork = async (
    userId: string,
    bidang: string,
    title: string,
    award: "emas" | "perak" | "none",
    daysBack: number,
  ) => {
    const eId = await enrollPerintis(userId);
    const [w] = await db
      .insert(s.works)
      .values({
        userId,
        enrollmentId: eId,
        source: "kelas",
        externalId: `work_perintis_${userId.slice(0, 8)}_${plotCounter.get(userId) ?? 0}`,
        title,
        body: `${title}. Tulisan tadabbur dari Siklus Perintis. (contoh karya)`,
        ayatRef: "Ayat pilihan (contoh)",
        seedTypeId: T(bidang).id,
        methods: [CARA_TANAM],
        reviewStatus: "diperiksa",
        reviewedBy: mentors[0]!.id,
        reviewedAt: daysAgo(daysBack - 2),
        award,
        plotIndex: nextPlot(userId),
        submittedAt: daysAgo(daysBack),
      })
      .returning();
    await db.insert(s.curation).values({ workId: w!.id, mentorPick: award !== "none", pengampuPick: award === "emas" });
    if (award === "emas") {
      await db.insert(s.events).values({
        name: "work.pengampu_picked",
        userId: pengampu.id,
        props: { workId: w!.id },
        occurredAt: daysAgo(40),
      });
    }
    return w!;
  };

  // Kebun Faiz: plot disusun ulang dari nol supaya urutannya sesuai daftar di atas.
  const faiz = U("faiz");
  const faizEnrollment = enrollmentByUser.get(faiz.id)!;
  plotCounter.set(faiz.id, 0);
  for (const [n, t] of FAIZ_TREES.entries()) {
    const back = 60 - n * 4;
    if (t.from === "perintis") {
      await addPerintisWork(faiz.id, t.bidang, t.title, t.award ?? "none", back);
      continue;
    }
    const isKelas = t.from === "kelas";
    const [w] = await db
      .insert(s.works)
      .values({
        userId: faiz.id,
        enrollmentId: isKelas ? faizEnrollment : null,
        source: isKelas ? "kelas" : "mandiri",
        externalId: isKelas ? "work_demo_faiz" : null,
        title: t.title,
        body: `${t.title}. Catatan tadabbur Faiz. (contoh karya)`,
        ayatRef: "Ayat pilihan (contoh)",
        seedTypeId: T(t.bidang).id,
        methods: [CARA_TANAM],
        // Karya kelas Faiz belum diperiksa → lencana jam pasir
        reviewStatus: isKelas ? "menunggu" : "diperiksa",
        assignedMentorId: isKelas ? null : mentors[0]!.id,
        assignedAt: isKelas ? null : daysAgo(back),
        reviewedBy: isKelas ? null : mentors[0]!.id,
        reviewedAt: isKelas ? null : daysAgo(back - 1),
        plotIndex: nextPlot(faiz.id),
        submittedAt: isKelas ? daysAgo(3) : daysAgo(back),
      })
      .returning();
    if (isKelas) {
      await db.insert(s.curation).values({ workId: w!.id });
      allWorks.push({ id: w!.id, group: 0 });
    }
    await db.insert(s.events).values({
      name: "work.submitted",
      userId: faiz.id,
      props: { workId: w!.id, source: isKelas ? "kelas" : "mandiri" },
      occurredAt: isKelas ? daysAgo(3) : daysAgo(back),
    });
  }
  for (const e of PERINTIS_EMAS) await addPerintisWork(U(e.username).id, e.bidang, e.title, "emas", 50);

  // ── Antrean karya mandiri (SPEC §6.4 butir 7) ──
  // Rafi → mentor kelompok terakhirnya (Mentor Hasan): tab "Untukku".
  // Bilal → 9 hari belum diperiksa Mentor Zahra: sudah pindah ke "Antrean bersama".
  const mandiriContoh = [
    { username: "rafi", mentor: mentors[0]!, title: "Doa di Ujung Malam", bidang: "akhlak", back: 2, shared: false },
    { username: "bilal", mentor: mentors[1]!, title: "Pasar dan Amanah", bidang: "ekonomi", back: 9, shared: true },
  ];
  for (const m of mandiriContoh) {
    const uid = U(m.username).id;
    await db.insert(s.works).values({
      userId: uid,
      source: "mandiri",
      title: m.title,
      body: `${m.title}. Tulisan di luar kelas. (contoh karya)`,
      ayatRef: "Ayat pilihan (contoh)",
      seedTypeId: T(m.bidang).id,
      methods: [CARA_TANAM],
      reviewStatus: "menunggu",
      assignedMentorId: m.mentor.id,
      assignedAt: daysAgo(m.back),
      inSharedQueue: m.shared,
      plotIndex: nextPlot(uid),
      submittedAt: daysAgo(m.back),
    });
  }

  // ── Kebun setiap pengguna ──
  for (const u of userRows) {
    const last = await db
      .select({ at: sql<Date | null>`max(${s.works.submittedAt})` })
      .from(s.works)
      .where(sql`${s.works.userId} = ${u.id}`);
    await db.insert(s.gardens).values({
      userId: u.id,
      cols: kebun.lahanAwal.kolom,
      rows: kebun.lahanAwal.baris,
      // Nadia lama tidak membuka kebunnya → pekerja tertidur (untuk dicoba)
      lastOwnerVisitAt: u.username === "nadia" ? daysAgo(20) : daysAgo(1),
      lastWorkAt: last[0]?.at ? new Date(last[0].at) : null,
    });
  }

  // ── Chat contoh ──
  await db.insert(s.messages).values([
    {
      channelId: forum!.id,
      userId: host.id,
      body: "Selamat datang di forum umum Tabur. Silakan saling menyapa.",
      pinned: true,
      createdAt: daysAgo(14),
    },
    {
      channelId: forum!.id,
      userId: U("rafi").id,
      body: "Ada yang sudah menyimak video 2? Bagian akhirnya dalam sekali.",
      createdAt: daysAgo(2),
    },
    {
      channelId: forum!.id,
      userId: U("nadia").id,
      body: "Sudah. Saya masih merenungkan ayat tentang sabar.",
      createdAt: daysAgo(2, -1),
    },
    ...groupChannels.map((c, i) => ({
      channelId: c.id,
      userId: mentors[i]!.id,
      body: "Silakan tulis satu ayat dari tema yang paling menyentuhmu pekan ini.",
      createdAt: daysAgo(5),
    })),
    // Meja mentor (keputusan #112): petani bertanya ke mentor lain selain mentor kelompoknya
    {
      channelId: meja!.id,
      userId: U("rafi").id,
      body: "Mentor, outline saya: pembuka kisah, ayat, lalu refleksi. Apakah ayatnya lebih baik di awal? (contoh)",
      createdAt: daysAgo(6),
    },
    {
      channelId: meja!.id,
      userId: mentors[1]!.id,
      body: "Boleh di awal bila kisahnya pendek. Coba tulis dua versi pembuka, lalu pilih yang paling jujur. (contoh)",
      createdAt: daysAgo(6, -2),
    },
  ]);

  // ── Amal Club, toko ──
  await seedAmal(db, U);
  await db.insert(s.products).values([
    {
      name: "Buku catatan tadabbur",
      description: "Buku catatan bergaris untuk menulis tadabbur harian.",
      price: null,
      color: "#d4e5b8",
    },
    { name: "Kaos Tabur", description: "Kaos katun dengan logo Tabur.", price: null, color: "#b9ea9a" },
    {
      name: "Tumbler Siklus Panen",
      description: "Tumbler 500 ml edisi Siklus Panen 1.",
      price: null,
      color: "#f6c445",
    },
    { name: "Tote bag Kebun Tabur", description: "Tas kanvas bergambar kebun Tabur.", price: null, color: "#e0c3a0" },
  ]);

  return { users: userRows.length, works: allWorks.length };
}

export async function resetDemo(db: DB) {
  await db.transaction(async (tx) => {
    await truncateAll(tx as unknown as DB);
    await seedDemo(tx as unknown as DB);
    await tx.insert(s.appSettings).values({ key: DEMO_SEED_SETTING, value: DEMO_SEED_VERSION });
  });
}

/**
 * Program Amal Club contoh (SPEC §7.4). Fundraiser menunjuk ke halaman tiruan /demo/tarahum.
 * Transaksi fiktif; dana terkumpul dihitung dari transaksi berhasil, sama seperti di layanan.
 */
async function seedAmal(db: DB, U: (username: string) => s.User) {
  const programs = await db
    .insert(s.amalPrograms)
    .values([
      {
        slug: "wakaf-asrama-putra",
        title: "Wakaf Pembangunan Asrama Putra (contoh)",
        description:
          "Asrama untuk 120 santri penghafal Qur'an. Dana dipakai bertahap: fondasi, struktur, lalu atap dan perabot. (contoh)",
        target: 1_500_000_000,
        fundraiserUrl: "/demo/tarahum/FR-DEMO-ASRAMA",
        tarahumFundraiserId: "FR-DEMO-ASRAMA",
        milestones: [
          { name: "Fondasi", target: 300_000_000 },
          { name: "Struktur bangunan", target: 900_000_000 },
          { name: "Atap dan perabot", target: 1_500_000_000 },
        ],
        status: "tampil" as const,
        sortOrder: 1,
      },
      {
        slug: "wakaf-madrasah-al-fatih",
        title: "Wakaf Pendidikan Madrasah Al-Fatih (contoh)",
        description: "Beasiswa dan perlengkapan belajar untuk santri Madrasah Al-Fatih. (contoh)",
        target: 250_000_000,
        fundraiserUrl: "/demo/tarahum/FR-DEMO-ALFATIH",
        tarahumFundraiserId: "FR-DEMO-ALFATIH",
        milestones: [
          { name: "Mushaf dan buku", target: 50_000_000 },
          { name: "Beasiswa satu semester", target: 150_000_000 },
          { name: "Beasiswa satu tahun", target: 250_000_000 },
        ],
        status: "tampil" as const,
        sortOrder: 2,
      },
      {
        slug: "wakaf-sumur-desa",
        title: "Wakaf Sumur Desa (contoh, draf)",
        description: "Draf program; belum tampil di situs. (contoh)",
        target: 100_000_000,
        fundraiserUrl: "/demo/tarahum/FR-DEMO-SUMUR",
        tarahumFundraiserId: "FR-DEMO-SUMUR",
        milestones: [],
        status: "draf" as const,
        sortOrder: 3,
      },
    ])
    .returning();
  const [asrama, alfatih] = programs;
  const faiz = U("faiz");
  type Tx = typeof s.amalTransactions.$inferInsert;
  const tx = (
    n: number,
    p: s.AmalProgram,
    amount: number,
    d: number,
    status: Tx["status"] = "berhasil",
    donorName: string | null = null,
    userId: string | null = null,
  ): Tx => ({
    tarahumTransactionId: `TRX-DEMO-${String(n).padStart(4, "0")}`,
    tarahumFundraiserId: p.tarahumFundraiserId,
    programId: p.id,
    amount,
    status,
    transactedAt: daysAgo(d, n % 12),
    donorName,
    userId,
    via: "webhook" as const,
  });
  const rows: Tx[] = [
    tx(1, asrama!, 250_000_000, 40, "berhasil", "Yayasan Contoh Amanah"),
    tx(2, asrama!, 120_000_000, 30),
    tx(3, asrama!, 50_000_000, 21, "berhasil", "Keluarga Rahmat (contoh)"),
    tx(4, asrama!, 500_000, 9, "berhasil", faiz.name, faiz.id),
    tx(5, asrama!, 15_000_000, 6),
    tx(6, asrama!, 1_000_000, 2, "berhasil", "Nadia (contoh)"),
    tx(7, asrama!, 200_000, 1, "menunggu"),
    tx(8, asrama!, 300_000, 1, "gagal"),
    tx(9, alfatih!, 60_000_000, 25, "berhasil", "Hamba Allah"),
    tx(10, alfatih!, 35_000_000, 12),
    tx(11, alfatih!, 2_500_000, 3, "berhasil", "Dimas (contoh)"),
    tx(12, alfatih!, 5_000_000, 4, "dikembalikan"),
  ];
  await db.insert(s.amalTransactions).values(rows);
  for (const p of programs) {
    const ok = rows.filter((r) => r.programId === p.id && r.status === "berhasil");
    await db
      .update(s.amalPrograms)
      .set({
        collected: ok.reduce((a, r) => a + r.amount, 0),
        donorCount: ok.length,
        lastTransactionAt: ok.length ? new Date(Math.max(...ok.map((r) => r.transactedAt.getTime()))) : null,
      })
      .where(eq(s.amalPrograms.id, p.id));
  }
}
