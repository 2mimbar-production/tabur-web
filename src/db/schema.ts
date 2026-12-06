/**
 * Skema basis data Web Tabur (SPEC §12).
 * Semua tabel punya id (uuid), created_at, updated_at.
 * Tabel tambahan di luar §12 (dicatat di docs/keputusan.md):
 *   notifications, message_reports, jobs.
 */
import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  customType,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const base = {
  id: uuid("id").primaryKey().defaultRandom(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

// ── Enum ──────────────────────────────────────────────
export const roleEnum = pgEnum("role", ["petani", "mentor", "pengampu", "host", "owner"]);
export const genderEnum = pgEnum("gender", ["ikhwan", "akhwat"]);
export const consentTypeEnum = pgEnum("consent_type", ["analitik_program", "no_refund"]);
export const seminarStatusEnum = pgEnum("seminar_status", ["draf", "buka", "tutup", "selesai"]);
export const ticketStatusEnum = pgEnum("ticket_status", ["aktif", "hadir", "hangus"]);
export const donationKindEnum = pgEnum("donation_kind", ["sedekah_tiket", "wakaf"]);
export const paymentStatusEnum = pgEnum("payment_status", ["pending", "paid", "failed", "expired"]);
export const classStatusEnum = pgEnum("class_status", ["draf", "buka", "berjalan", "selesai"]);
/** Fase kelas yang digerakkan host (keputusan #104). Urutan di `src/config/fase.ts`. */
export const classPhaseEnum = pgEnum("class_phase", [
  "persiapan",
  "perkenalan",
  "materi",
  "live",
  "ide",
  "menulis",
  "kurasi",
  "panen",
]);
export const enrollmentStatusEnum = pgEnum("enrollment_status", ["menunggu_kh", "terbuka"]);
export const seedTypeStatusEnum = pgEnum("seed_type_status", ["draf", "final"]);
export const plantShapeEnum = pgEnum("plant_shape", ["round", "palm", "ground", "vine"]);
export const tasteStatusEnum = pgEnum("taste_status", ["menunggu", "diizinkan", "ditolak"]);
export const groupCurationStatusEnum = pgEnum("group_curation_status", ["berjalan", "dikirim_mentor"]);
export const classCurationStatusEnum = pgEnum("class_curation_status", ["berjalan", "ditetapkan"]);
export const channelKindEnum = pgEnum("channel_kind", ["forum", "group", "dm", "meja"]);
export const productStatusEnum = pgEnum("product_status", ["draf", "preorder", "habis"]);
export const preorderStatusEnum = pgEnum("preorder_status", ["dipesan", "dibatalkan", "dikirim"]);

// ── Akun ──────────────────────────────────────────────
export const users = pgTable("users", {
  ...base,
  thalibId: text("thalib_id").notNull().unique(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  phone: text("phone"),
  gender: genderEnum("gender"),
  birthDate: text("birth_date"),
  city: text("city"),
  username: text("username").notNull().unique(),
  role: roleEnum("role").notNull().default("petani"),
  /** @deprecated Privasi kebun kini di gardens.is_private (SPEC §12 baru). Kolom dipertahankan untuk kompatibilitas. */
  gardenPrivate: boolean("garden_private").notNull().default(false),
  isDemo: boolean("is_demo").notNull().default(false),
});

export const consents = pgTable(
  "consents",
  {
    ...base,
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: consentTypeEnum("type").notNull(),
    contextId: uuid("context_id"),
    givenAt: timestamp("given_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("consents_user_idx").on(t.userId)],
);

// ── Seminar & tiket ───────────────────────────────────
const bytea = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => "bytea" });

/** Gambar yang diunggah host (laman seminar/kelas). Disimpan di basis data, disajikan lewat /api/gambar/[id]. */
export const images = pgTable("images", {
  ...base,
  mime: text("mime").notNull(),
  bytes: integer("bytes").notNull(),
  data: bytea("data").notNull(),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
});

/** Satu baris susunan acara seminar, mis. { waktu: "08.00", acara: "Pembukaan" }. */
export type RundownItem = { waktu: string; acara: string };

export type TicketField = {
  key: string;
  label: string;
  /** text = isian pendek, textarea = isian panjang, multi = boleh pilih lebih dari satu, checkbox = centang tunggal. */
  type: "text" | "textarea" | "select" | "radio" | "multi" | "checkbox";
  options?: string[];
  required?: boolean;
  /** Opsi yang membuka isian bebas tambahan (mis. "Lainnya"); jawabannya disimpan di `${key}_lainnya`. */
  otherOption?: string;
  hint?: string;
};

export const seminars = pgTable("seminars", {
  ...base,
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  theme: text("theme"),
  description: text("description"),
  speaker: text("speaker"),
  startsAt: timestamp("starts_at", { withTimezone: true }),
  venue: text("venue"),
  capacity: integer("capacity").notNull().default(500),
  status: seminarStatusEnum("status").notNull().default("draf"),
  ticketFields: jsonb("ticket_fields").$type<TicketField[]>().notNull().default([]),
  rundown: jsonb("rundown").$type<RundownItem[]>().notNull().default([]),
  imageId: uuid("image_id").references(() => images.id, { onDelete: "set null" }),
  /** Kelas lanjutan setelah seminar ini (satu Siklus Panen). */
  classId: uuid("class_id").references(() => classes.id, { onDelete: "set null" }),
  reminderSentAt: timestamp("reminder_sent_at", { withTimezone: true }),
});

export const tickets = pgTable(
  "tickets",
  {
    ...base,
    seminarId: uuid("seminar_id")
      .notNull()
      .references(() => seminars.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    code: text("code").notNull().unique(),
    status: ticketStatusEnum("status").notNull().default("aktif"),
    answers: jsonb("answers").$type<Record<string, string | boolean>>().notNull().default({}),
    agreeHangus: boolean("agree_hangus").notNull().default(false),
    checkedInAt: timestamp("checked_in_at", { withTimezone: true }),
    /** Panitia/host yang memindai (laman panitia, SPEC §6.1a). */
    checkedInBy: uuid("checked_in_by").references(() => users.id, { onDelete: "set null" }),
  },
  (t) => [uniqueIndex("tickets_seminar_user_uq").on(t.seminarId, t.userId)],
);

/**
 * Panitia seminar (SPEC §6.1a): penugasan per seminar, bukan peran utama.
 * Berakhir otomatis saat seminar berstatus `selesai` (disaring, tidak dihapus).
 */
export const seminarStaff = pgTable(
  "seminar_staff",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    seminarId: uuid("seminar_id")
      .notNull()
      .references(() => seminars.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    addedBy: uuid("added_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("seminar_staff_uq").on(t.seminarId, t.userId)],
);

/** Pindaian yang sudah diproses (idempoten untuk antrean offline laman panitia). */
export const checkinScans = pgTable("checkin_scans", {
  scanId: text("scan_id").primaryKey(),
  ticketId: uuid("ticket_id").references(() => tickets.id, { onDelete: "cascade" }),
  staffId: uuid("staff_id").references(() => users.id, { onDelete: "set null" }),
  result: text("result").notNull(),
  scannedAt: timestamp("scanned_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const donations = pgTable("donations", {
  ...base,
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  ticketId: uuid("ticket_id").references(() => tickets.id, { onDelete: "set null" }),
  seminarId: uuid("seminar_id").references(() => seminars.id, { onDelete: "set null" }),
  kind: donationKindEnum("kind").notNull(),
  amount: integer("amount").notNull(),
  akadText: text("akad_text").notNull(),
  orderId: text("order_id").notNull().unique(),
  status: paymentStatusEnum("status").notNull().default("pending"),
  inviteEligible: boolean("invite_eligible").notNull().default(false),
  // Isian tiket yang menunggu sedekah lunas (keputusan: tiket terbit setelah paid)
  ticketDraft: jsonb("ticket_draft").$type<{
    answers: Record<string, string | boolean>;
    agreeHangus: boolean;
    utm?: Record<string, string>;
  }>(),
  paidAt: timestamp("paid_at", { withTimezone: true }),
});

// ── Kelas ─────────────────────────────────────────────
export const classes = pgTable("classes", {
  ...base,
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  cycleNo: integer("cycle_no").notNull().default(1),
  theme: text("theme"),
  description: text("description"),
  price: integer("price"),
  priceIsExample: boolean("price_is_example").notNull().default(false),
  khCourseRef: text("kh_course_ref"),
  status: classStatusEnum("status").notNull().default("draf"),
  phase: classPhaseEnum("phase").notNull().default("persiapan"),
  phaseStartedAt: timestamp("phase_started_at", { withTimezone: true }).notNull().defaultNow(),
  startsAt: timestamp("starts_at", { withTimezone: true }),
  mentorCapacity: integer("mentor_capacity").notNull().default(50),
  imageId: uuid("image_id").references(() => images.id, { onDelete: "set null" }),
  /** Ruang Pertanyaan Live ditutup (sesi live dimulai). Null = masih menerima pertanyaan. */
  liveQuestionsClosedAt: timestamp("live_questions_closed_at", { withTimezone: true }),
});

export const orders = pgTable("orders", {
  ...base,
  classId: uuid("class_id")
    .notNull()
    .references(() => classes.id, { onDelete: "cascade" }),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  orderId: text("order_id").notNull().unique(),
  amount: integer("amount").notNull(),
  status: paymentStatusEnum("status").notNull().default("pending"),
  utm: jsonb("utm").$type<Record<string, string>>(),
  paidAt: timestamp("paid_at", { withTimezone: true }),
});

/** Riwayat pergantian fase kelas (lanjut atau mundur), untuk host dan laman kelas peserta. */
export const classPhaseLog = pgTable("class_phase_log", {
  ...base,
  classId: uuid("class_id")
    .notNull()
    .references(() => classes.id, { onDelete: "cascade" }),
  from: classPhaseEnum("from_phase").notNull(),
  to: classPhaseEnum("to_phase").notNull(),
  backward: boolean("backward").notNull().default(false),
  actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
});

export const liveQuestionStatusEnum = pgEnum("live_question_status", ["aktif", "dibahas", "disembunyikan"]);

/** Ruang Pertanyaan Live (keputusan #109): satu per kelas, terpisah dari forum umum. */
export const liveQuestions = pgTable(
  "live_questions",
  {
    ...base,
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    status: liveQuestionStatusEnum("status").notNull().default("aktif"),
    handledBy: uuid("handled_by").references(() => users.id, { onDelete: "set null" }),
    handledAt: timestamp("handled_at", { withTimezone: true }),
  },
  (t) => [index("live_questions_class_idx").on(t.classId)],
);

/** "Saya juga ingin bertanya" (+1): satu suara per orang per pertanyaan. */
export const liveQuestionVotes = pgTable(
  "live_question_votes",
  {
    ...base,
    questionId: uuid("question_id")
      .notNull()
      .references(() => liveQuestions.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
  },
  (t) => [uniqueIndex("live_question_votes_uq").on(t.questionId, t.userId)],
);

export const groups = pgTable("groups", {
  ...base,
  classId: uuid("class_id")
    .notNull()
    .references(() => classes.id, { onDelete: "cascade" }),
  mentorId: uuid("mentor_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  /** Bidang pekerjaan yang menjadi fokus kelompok (dipakai usulan pembagian, keputusan #87). */
  focus: text("focus"),
});

export const enrollments = pgTable(
  "enrollments",
  {
    ...base,
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    groupId: uuid("group_id").references(() => groups.id, { onDelete: "set null" }),
    orderId: text("order_id"),
    status: enrollmentStatusEnum("status").notNull().default("menunggu_kh"),
    khEnrollmentId: text("kh_enrollment_id"),
    classUrl: text("class_url"),
    stage: text("stage"),
    lastVideo: jsonb("last_video").$type<{ videoId: string; percent: number; at: string }>(),
  },
  (t) => [uniqueIndex("enrollments_class_user_uq").on(t.classId, t.userId)],
);

// ── Integrasi ─────────────────────────────────────────
export const integrationEvents = pgTable("integration_events", {
  ...base,
  source: text("source").notNull(),
  externalId: text("external_id").notNull().unique(),
  type: text("type").notNull(),
  payload: jsonb("payload").notNull(),
  processedAt: timestamp("processed_at", { withTimezone: true }),
  error: text("error"),
});

export const classActivity = pgTable(
  "class_activity",
  {
    ...base,
    enrollmentId: uuid("enrollment_id")
      .notNull()
      .references(() => enrollments.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    data: jsonb("data").notNull(),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
  },
  (t) => [index("class_activity_enrollment_idx").on(t.enrollmentId)],
);

// ── Kebun ─────────────────────────────────────────────
export const seedTypes = pgTable("seed_types", {
  ...base,
  bidang: text("bidang").notNull().unique(),
  name: text("name").notNull(),
  shape: plantShapeEnum("shape").notNull(),
  leafColor: text("leaf_color").notNull(),
  fruitColor: text("fruit_color").notNull(),
  dalil: text("dalil"),
  status: seedTypeStatusEnum("status").notNull().default("draf"),
});

/** Kebun per pengguna (SPEC §9). Lahan bertambah hanya lewat "Perluas lahan". */
export const gardens = pgTable("gardens", {
  ...base,
  userId: uuid("user_id")
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: "cascade" }),
  cols: integer("cols").notNull(),
  rows: integer("rows").notNull(),
  isPrivate: boolean("is_private").notNull().default(false),
  lastOwnerVisitAt: timestamp("last_owner_visit_at", { withTimezone: true }),
  lastWorkAt: timestamp("last_work_at", { withTimezone: true }),
  lastInactiveNoticeAt: timestamp("last_inactive_notice_at", { withTimezone: true }),
  lastFullNoticeAt: timestamp("last_full_notice_at", { withTimezone: true }),
});

/** Cara tanam (metodologi tadabbur). TODO(produser): daftar selain "Tadabbur tematik" dari Ustadz Budi. */
export const methods = pgTable("methods", {
  ...base,
  name: text("name").notNull().unique(),
  status: seedTypeStatusEnum("status").notNull().default("draf"),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const workSourceEnum = pgEnum("work_source", ["kelas", "mandiri"]);
export const reviewStatusEnum = pgEnum("review_status", ["menunggu", "diperiksa"]);
export const awardEnum = pgEnum("award", ["none", "perak", "emas"]);

/**
 * Berkas asli karya (Word, txt, PDF) yang diunggah penulis (keputusan #111). Isi karya tetap teks;
 * berkas hanya bisa diunduh penulis, mentor, pengampu, host, owner, dan tidak tampil di kebun.
 */
export const workFiles = pgTable("work_files", {
  ...base,
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  mime: text("mime").notNull(),
  bytes: integer("bytes").notNull(),
  data: bytea("data").notNull(),
});

/** Satu karya = satu pohon yang berbuah (SPEC §9.1). */
export const works = pgTable(
  "works",
  {
    ...base,
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    enrollmentId: uuid("enrollment_id").references(() => enrollments.id, { onDelete: "set null" }),
    source: workSourceEnum("source").notNull().default("kelas"),
    externalId: text("external_id").unique(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    ayatRef: text("ayat_ref").notNull().default(""),
    seedTypeId: uuid("seed_type_id").references(() => seedTypes.id, { onDelete: "set null" }),
    methods: text("methods")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    reviewStatus: reviewStatusEnum("review_status").notNull().default("menunggu"),
    /** Karya mandiri: mentor yang ditugasi memeriksa (SPEC §6.4 butir 7). */
    assignedMentorId: uuid("assigned_mentor_id").references(() => users.id, { onDelete: "set null" }),
    /** Karya mandiri di antrean bersama (terlihat semua mentor aktif). */
    inSharedQueue: boolean("in_shared_queue").notNull().default(false),
    /** Kapan karya ditugaskan ke mentor saat ini (awal hitungan 7 hari). */
    assignedAt: timestamp("assigned_at", { withTimezone: true }),
    reviewedBy: uuid("reviewed_by").references(() => users.id, { onDelete: "set null" }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    award: awardEnum("award").notNull().default("none"),
    plotIndex: integer("plot_index"),
    submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull(),
    fileId: uuid("file_id").references(() => workFiles.id, { onDelete: "set null" }),
  },
  (t) => [index("works_user_idx").on(t.userId), uniqueIndex("works_user_plot_uq").on(t.userId, t.plotIndex)],
);

export const tasteRequests = pgTable(
  "taste_requests",
  {
    ...base,
    workId: uuid("work_id")
      .notNull()
      .references(() => works.id, { onDelete: "cascade" }),
    requesterId: uuid("requester_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    status: tasteStatusEnum("status").notNull().default("menunggu"),
  },
  (t) => [uniqueIndex("taste_requests_work_requester_uq").on(t.workId, t.requesterId)],
);

// ── Kurasi & rapor ────────────────────────────────────
export const curation = pgTable("curation", {
  ...base,
  workId: uuid("work_id")
    .notNull()
    .unique()
    .references(() => works.id, { onDelete: "cascade" }),
  mentorPick: boolean("mentor_pick").notNull().default(false),
  pengampuPick: boolean("pengampu_pick").notNull().default(false),
});

export const groupCuration = pgTable("group_curation", {
  ...base,
  groupId: uuid("group_id")
    .notNull()
    .unique()
    .references(() => groups.id, { onDelete: "cascade" }),
  status: groupCurationStatusEnum("status").notNull().default("berjalan"),
  sentAt: timestamp("sent_at", { withTimezone: true }),
});

export const classCuration = pgTable("class_curation", {
  ...base,
  classId: uuid("class_id")
    .notNull()
    .unique()
    .references(() => classes.id, { onDelete: "cascade" }),
  status: classCurationStatusEnum("status").notNull().default("berjalan"),
  decidedAt: timestamp("decided_at", { withTimezone: true }),
});

export const reportNotes = pgTable("report_notes", {
  ...base,
  enrollmentId: uuid("enrollment_id")
    .notNull()
    .unique()
    .references(() => enrollments.id, { onDelete: "cascade" }),
  mentorId: uuid("mentor_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  note: text("note").notNull(),
});

/** Disiapkan untuk halaman "Hasil Panen" (belum dibangun di tahap ini, SPEC §6.4 butir 5). */
export const publications = pgTable("publications", {
  ...base,
  workId: uuid("work_id")
    .notNull()
    .unique()
    .references(() => works.id, { onDelete: "cascade" }),
  publishedBy: uuid("published_by")
    .notNull()
    .references(() => users.id),
  publishedAt: timestamp("published_at", { withTimezone: true }).notNull().defaultNow(),
  withdrawnAt: timestamp("withdrawn_at", { withTimezone: true }),
});

// ── Chat ──────────────────────────────────────────────
export const channels = pgTable("channels", {
  ...base,
  kind: channelKindEnum("kind").notNull(),
  name: text("name").notNull(),
  classId: uuid("class_id").references(() => classes.id, { onDelete: "cascade" }),
  groupId: uuid("group_id").references(() => groups.id, { onDelete: "cascade" }),
});

export const channelMembers = pgTable(
  "channel_members",
  {
    ...base,
    channelId: uuid("channel_id")
      .notNull()
      .references(() => channels.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: text("role").notNull().default("anggota"),
    lastReadAt: timestamp("last_read_at", { withTimezone: true })
      .notNull()
      .default(sql`'epoch'`),
  },
  (t) => [uniqueIndex("channel_members_uq").on(t.channelId, t.userId)],
);

export const messages = pgTable(
  "messages",
  {
    ...base,
    channelId: uuid("channel_id")
      .notNull()
      .references(() => channels.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    replyTo: uuid("reply_to"),
    pinned: boolean("pinned").notNull().default(false),
    /** Pengumuman host di forum: otomatis disematkan dan dikirim push ke semua peserta kelas (keputusan #88). */
    announcement: boolean("announcement").notNull().default(false),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    deletedBy: uuid("deleted_by"),
  },
  (t) => [index("messages_channel_created_idx").on(t.channelId, t.createdAt)],
);

export const messageReports = pgTable("message_reports", {
  ...base,
  messageId: uuid("message_id")
    .notNull()
    .references(() => messages.id, { onDelete: "cascade" }),
  reporterId: uuid("reporter_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  reason: text("reason"),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
});

// ── Notifikasi ────────────────────────────────────────
export const pushSubscriptions = pgTable("push_subscriptions", {
  ...base,
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  endpoint: text("endpoint").notNull().unique(),
  keys: jsonb("keys").$type<{ p256dh: string; auth: string }>().notNull(),
});

export const notifications = pgTable(
  "notifications",
  {
    ...base,
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    body: text("body").notNull(),
    url: text("url").notNull(),
    readAt: timestamp("read_at", { withTimezone: true }),
    channel: text("channel").notNull().default("inapp"),
  },
  (t) => [index("notifications_user_idx").on(t.userId, t.createdAt)],
);

// ── Amal Club & toko ──────────────────────────────────
/**
 * Program wakaf Amal Club (SPEC §7.4). Diinput host; donasi terjadi di fundraiser Tarahum.
 * `collected`/`donor_count` adalah cermin dari `amal_transactions` berstatus berhasil
 * (Tarahum = sumber kebenaran), dihitung ulang setiap ada transaksi masuk.
 */
export const amalProgramStatusEnum = pgEnum("amal_program_status", ["draf", "tampil", "selesai"]);
export const amalTxStatusEnum = pgEnum("amal_tx_status", ["menunggu", "berhasil", "gagal", "dikembalikan"]);

export type AmalMilestone = { name: string; target: number };

export const amalPrograms = pgTable("amal_programs", {
  ...base,
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  description: text("description"),
  /** Target dana (Rp). bigint: target wakaf bisa melebihi 2,1 miliar. */
  target: bigint("target", { mode: "number" }).notNull(),
  /** Link fundraiser dari Tarahum (tujuan tombol "Beramal Sekarang"). */
  fundraiserUrl: text("fundraiser_url").notNull(),
  /** ID fundraiser di Tarahum, untuk mencocokkan transaksi yang masuk. */
  tarahumFundraiserId: text("tarahum_fundraiser_id").notNull().unique(),
  milestones: jsonb("milestones").$type<AmalMilestone[]>().notNull().default([]),
  status: amalProgramStatusEnum("status").notNull().default("draf"),
  sortOrder: integer("sort_order").notNull().default(0),
  collected: bigint("collected", { mode: "number" }).notNull().default(0),
  donorCount: integer("donor_count").notNull().default(0),
  lastTransactionAt: timestamp("last_transaction_at", { withTimezone: true }),
});

/** Cermin transaksi fundraiser dari Tarahum. Unik per ID transaksi Tarahum (cegah hitung ganda). */
export const amalTransactions = pgTable(
  "amal_transactions",
  {
    ...base,
    tarahumTransactionId: text("tarahum_transaction_id").notNull().unique(),
    tarahumFundraiserId: text("tarahum_fundraiser_id").notNull(),
    /** null bila fundraiser belum terdaftar di Tabur (disimpan untuk diperiksa host). */
    programId: uuid("program_id").references(() => amalPrograms.id, { onDelete: "set null" }),
    amount: bigint("amount", { mode: "number" }).notNull(),
    status: amalTxStatusEnum("status").notNull(),
    transactedAt: timestamp("transacted_at", { withTimezone: true }).notNull(),
    /** Identitas hanya disimpan bila donatur mengizinkan. Tanpa email/WA. */
    donorName: text("donor_name"),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    /** Asal data: webhook atau rekonsiliasi (tarik ulang). */
    via: text("via").notNull().default("webhook"),
  },
  (t) => [index("amal_tx_program_idx").on(t.programId, t.status)],
);

export const products = pgTable("products", {
  ...base,
  name: text("name").notNull(),
  description: text("description"),
  price: integer("price"),
  status: productStatusEnum("status").notNull().default("preorder"),
  color: text("color"),
});

export const preorders = pgTable("preorders", {
  ...base,
  productId: uuid("product_id")
    .notNull()
    .references(() => products.id, { onDelete: "cascade" }),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  qty: integer("qty").notNull().default(1),
  status: preorderStatusEnum("status").notNull().default("dipesan"),
});

// ── Analitik ──────────────────────────────────────────
export const events = pgTable(
  "events",
  {
    ...base,
    name: text("name").notNull(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    props: jsonb("props").$type<Record<string, unknown>>().notNull().default({}),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("events_name_idx").on(t.name), index("events_occurred_idx").on(t.occurredAt)],
);

// ── Antrean tugas (coba ulang dengan backoff) ─────────
export const jobs = pgTable(
  "jobs",
  {
    ...base,
    kind: text("kind").notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    attempts: integer("attempts").notNull().default(0),
    runAfter: timestamp("run_after", { withTimezone: true }).notNull().defaultNow(),
    lastError: text("last_error"),
    doneAt: timestamp("done_at", { withTimezone: true }),
    failedAt: timestamp("failed_at", { withTimezone: true }),
  },
  (t) => [index("jobs_pending_idx").on(t.doneAt, t.runAfter)],
);

export type User = typeof users.$inferSelect;
export type Role = (typeof roleEnum.enumValues)[number];
export type Seminar = typeof seminars.$inferSelect;
export type Ticket = typeof tickets.$inferSelect;
export type Class = typeof classes.$inferSelect;
export type Enrollment = typeof enrollments.$inferSelect;
export type SeedType = typeof seedTypes.$inferSelect;
export type Garden = typeof gardens.$inferSelect;
export type WorkSource = (typeof workSourceEnum.enumValues)[number];
export type Award = (typeof awardEnum.enumValues)[number];
export type Work = typeof works.$inferSelect;
export type Channel = typeof channels.$inferSelect;
export type Message = typeof messages.$inferSelect;
export type AmalProgram = typeof amalPrograms.$inferSelect;
export type AmalTransaction = typeof amalTransactions.$inferSelect;

// ── Pengaturan sistem (owner) ─────────────────────────
export const appSettings = pgTable("app_settings", {
  ...base,
  key: text("key").notNull().unique(),
  value: jsonb("value").notNull(),
});
export type ClassPhase = (typeof classPhaseEnum.enumValues)[number];
