import "server-only";
import { and, asc, count, desc, eq, ilike, inArray, ne, or, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  classes,
  donations,
  enrollments,
  groups,
  images,
  seminars,
  tickets,
  users,
  works,
  type RundownItem,
  type TicketField,
  type User,
} from "@/db/schema";
import { k } from "@/content/kamus";
import { program } from "@/config/program";
import { track } from "@/lib/analytics";

/**
 * Pengelola acara host (keputusan #86): membuat dan mengubah seminar serta kelas,
 * isi laman acara, isian tiket, gambar, dan tabel peserta. Semua dipanggil dari aksi
 * server yang sudah memeriksa hak `content.manage`.
 */
export class AcaraError extends Error {}

const e = k.host.acara.errors;

// ── Slug ───────────────────────────────────────────────
export function slugify(s: string) {
  return (
    s
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "acara"
  );
}

async function uniqueSlug(table: typeof seminars | typeof classes, base: string, exceptId?: string) {
  let slug = slugify(base);
  for (let i = 2; ; i++) {
    const [row] = await db
      .select({ id: table.id })
      .from(table)
      .where(exceptId ? and(eq(table.slug, slug), ne(table.id, exceptId)) : eq(table.slug, slug))
      .limit(1);
    if (!row) return slug;
    slug = `${slugify(base)}-${i}`;
  }
}

// ── Isian tiket ───────────────────────────────────────
const fieldSchema = z.object({
  key: z.string().regex(/^[a-z][a-z0-9_]{0,39}$/),
  label: z.string().trim().min(1).max(200),
  type: z.enum(["text", "textarea", "select", "radio", "multi", "checkbox"]),
  options: z.array(z.string().trim().min(1).max(120)).max(40).optional(),
  required: z.boolean().optional(),
  otherOption: z.string().trim().max(120).optional(),
  hint: z.string().trim().max(300).optional(),
});

/** Validasi isian tiket dari editor: kunci unik, pilihan wajib untuk tipe pilihan, "lainnya" harus salah satu pilihan. */
export function validasiIsian(raw: unknown): TicketField[] {
  const parsed = z.array(fieldSchema).max(30).safeParse(raw);
  if (!parsed.success) throw new AcaraError(e.isianTidakValid);
  const keys = new Set<string>();
  return parsed.data.map((f) => {
    if (keys.has(f.key)) throw new AcaraError(e.kunciGanda(f.label));
    keys.add(f.key);
    const butuhPilihan = f.type === "select" || f.type === "radio" || f.type === "multi";
    const options = butuhPilihan ? [...new Set(f.options ?? [])] : undefined;
    if (butuhPilihan && (!options || options.length < 2)) throw new AcaraError(e.pilihanKurang(f.label));
    const otherOption = butuhPilihan && f.otherOption ? f.otherOption : undefined;
    if (otherOption && !options!.includes(otherOption)) throw new AcaraError(e.lainnyaBukanPilihan(f.label));
    const out: TicketField = { key: f.key, label: f.label, type: f.type };
    if (options) out.options = options;
    if (f.required) out.required = true;
    if (otherOption) out.otherOption = otherOption;
    if (f.hint) out.hint = f.hint;
    return out;
  });
}

// ── Seminar ───────────────────────────────────────────
const optText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => v || null);

const seminarSchema = z.object({
  title: z.string().trim().min(3).max(120),
  theme: optText(200),
  description: optText(5000),
  speaker: optText(200),
  venue: optText(300),
  startsAt: z.date().nullable(),
  capacity: z.number().int().min(1).max(100_000),
  status: z.enum(["draf", "buka", "tutup"]),
  rundown: z
    .array(z.object({ waktu: z.string().trim().max(40), acara: z.string().trim().max(300) }))
    .max(40)
    .transform((r) => r.filter((x) => x.acara) as RundownItem[]),
  imageId: z.string().uuid().nullable(),
  classId: z.string().uuid().nullable(),
  ticketFields: z.unknown(),
});
export type SeminarInput = z.input<typeof seminarSchema>;

export async function simpanSeminar(host: User, input: SeminarInput, id?: string) {
  const p = seminarSchema.safeParse(input);
  if (!p.success) throw new AcaraError(pesanZod(p.error));
  const ticketFields = validasiIsian(p.data.ticketFields);
  const { ticketFields: _tf, ...rest } = p.data;
  void _tf;
  if (id) {
    const [cur] = await db.select().from(seminars).where(eq(seminars.id, id)).limit(1);
    if (!cur) throw new AcaraError(e.tidakAda);
    // Seminar yang sudah ditutup (tiket sudah hangus) tidak dibuka lagi lewat form.
    const status = cur.status === "selesai" ? "selesai" : rest.status;
    const terisi = await db.select({ n: count() }).from(tickets).where(eq(tickets.seminarId, id));
    if ((terisi[0]?.n ?? 0) > rest.capacity) throw new AcaraError(e.kuotaKurang(terisi[0]!.n));
    await db
      .update(seminars)
      .set({ ...rest, status, ticketFields })
      .where(eq(seminars.id, id));
    await track("content.saved", { kind: "seminar", id, status }, host.id);
    return { id, slug: cur.slug };
  }
  const slug = await uniqueSlug(seminars, rest.title);
  const [row] = await db
    .insert(seminars)
    .values({ ...rest, slug, ticketFields })
    .returning({ id: seminars.id, slug: seminars.slug });
  await track("content.saved", { kind: "seminar", id: row!.id, status: rest.status, baru: true }, host.id);
  return row!;
}

// ── Kelas ─────────────────────────────────────────────
const kelasSchema = z.object({
  title: z.string().trim().min(3).max(120),
  cycleNo: z.number().int().min(0).max(999),
  theme: optText(200),
  description: optText(5000),
  price: z.number().int().min(1000).max(100_000_000).nullable(),
  priceIsExample: z.boolean(),
  status: z.enum(["draf", "buka", "berjalan", "selesai"]),
  startsAt: z.date().nullable(),
  mentorCapacity: z.number().int().min(1).max(500),
  khCourseRef: optText(120),
  imageId: z.string().uuid().nullable(),
});
export type KelasInput = z.input<typeof kelasSchema>;

export async function simpanKelas(host: User, input: KelasInput, id?: string) {
  const p = kelasSchema.safeParse(input);
  if (!p.success) throw new AcaraError(pesanZod(p.error));
  // Pendaftaran tidak bisa dibuka sebelum harga diisi (Midtrans menolak Rp0).
  if (p.data.status === "buka" && p.data.price === null) throw new AcaraError(e.hargaDuluan);
  if (id) {
    const [cur] = await db.select().from(classes).where(eq(classes.id, id)).limit(1);
    if (!cur) throw new AcaraError(e.tidakAda);
    await db.update(classes).set(p.data).where(eq(classes.id, id));
    await track("content.saved", { kind: "kelas", id, status: p.data.status }, host.id);
    return { id, slug: cur.slug };
  }
  const slug = await uniqueSlug(classes, p.data.title);
  const [row] = await db
    .insert(classes)
    .values({ ...p.data, slug })
    .returning({ id: classes.id, slug: classes.slug });
  await track("content.saved", { kind: "kelas", id: row!.id, status: p.data.status, baru: true }, host.id);
  return row!;
}

function pesanZod(err: z.ZodError) {
  const f = err.issues[0]?.path[0];
  const label =
    typeof f === "string" && f in k.host.acara.field ? k.host.acara.field[f as keyof typeof k.host.acara.field] : null;
  return label ? e.fieldTidakValid(label) : e.isianTidakValid;
}

// ── Gambar ────────────────────────────────────────────
export const GAMBAR_MIME = ["image/jpeg", "image/png", "image/webp"] as const;
export const GAMBAR_MAKS_BYTE = 1_500_000;

export async function simpanGambar(host: User, file: { type: string; size: number; bytes: Buffer }) {
  if (!GAMBAR_MIME.includes(file.type as (typeof GAMBAR_MIME)[number])) throw new AcaraError(e.gambarJenis);
  if (file.size > GAMBAR_MAKS_BYTE || file.bytes.length > GAMBAR_MAKS_BYTE) throw new AcaraError(e.gambarBesar);
  const [row] = await db
    .insert(images)
    .values({ mime: file.type, bytes: file.bytes.length, data: file.bytes, createdBy: host.id })
    .returning({ id: images.id });
  return row!.id;
}

export async function ambilGambar(id: string) {
  if (!z.string().uuid().safeParse(id).success) return null;
  const [row] = await db.select().from(images).where(eq(images.id, id)).limit(1);
  return row ?? null;
}

// ── Daftar & tabel ────────────────────────────────────
export async function daftarSeminar() {
  const rows = await db.select().from(seminars).orderBy(desc(seminars.createdAt));
  const ids = rows.map((r) => r.id);
  const stats = ids.length
    ? await db
        .select({ seminarId: tickets.seminarId, status: tickets.status, n: count() })
        .from(tickets)
        .where(inArray(tickets.seminarId, ids))
        .groupBy(tickets.seminarId, tickets.status)
    : [];
  return rows.map((s) => {
    const st = { aktif: 0, hadir: 0, hangus: 0, total: 0 };
    for (const r of stats.filter((x) => x.seminarId === s.id)) {
      st[r.status] = r.n;
      st.total += r.n;
    }
    return { ...s, st };
  });
}

export async function daftarKelas() {
  const rows = await db.select().from(classes).orderBy(desc(classes.cycleNo), desc(classes.createdAt));
  const ids = rows.map((r) => r.id);
  const [peserta, kelompok] = ids.length
    ? await Promise.all([
        db
          .select({ classId: enrollments.classId, status: enrollments.status, n: count() })
          .from(enrollments)
          .where(inArray(enrollments.classId, ids))
          .groupBy(enrollments.classId, enrollments.status),
        db
          .select({ classId: groups.classId, n: count() })
          .from(groups)
          .where(inArray(groups.classId, ids))
          .groupBy(groups.classId),
      ])
    : [[], []];
  return rows.map((c) => ({
    ...c,
    terbuka: peserta.find((p) => p.classId === c.id && p.status === "terbuka")?.n ?? 0,
    menunggu: peserta.find((p) => p.classId === c.id && p.status === "menunggu_kh")?.n ?? 0,
    kelompok: kelompok.find((g) => g.classId === c.id)?.n ?? 0,
  }));
}

export async function ambilSeminar(id: string) {
  if (!z.string().uuid().safeParse(id).success) return null;
  const [s] = await db.select().from(seminars).where(eq(seminars.id, id)).limit(1);
  return s ?? null;
}

export async function ambilKelas(id: string) {
  if (!z.string().uuid().safeParse(id).success) return null;
  const [c] = await db.select().from(classes).where(eq(classes.id, id)).limit(1);
  return c ?? null;
}

export const STATUS_TIKET = ["aktif", "hadir", "hangus"] as const;

/** Tabel peserta seminar: tiket, jawaban isian, undangan khusus, check-in. Tanpa email/WA (cukup dari ekspor owner). */
export async function pesertaSeminar(seminarId: string, opts: { q?: string; status?: string } = {}) {
  const conds = [eq(tickets.seminarId, seminarId)];
  const q = opts.q?.trim();
  if (q) conds.push(or(ilike(users.name, `%${q}%`), ilike(tickets.code, `%${q}%`))!);
  if (opts.status && (STATUS_TIKET as readonly string[]).includes(opts.status))
    conds.push(eq(tickets.status, opts.status as (typeof STATUS_TIKET)[number]));
  const rows = await db
    .select({
      id: tickets.id,
      code: tickets.code,
      status: tickets.status,
      answers: tickets.answers,
      createdAt: tickets.createdAt,
      checkedInAt: tickets.checkedInAt,
      name: users.name,
      undangan: sql<boolean>`exists (select 1 from ${donations} d where d.user_id = ${tickets.userId}
        and d.seminar_id = ${tickets.seminarId} and d.invite_eligible = true)`,
    })
    .from(tickets)
    .innerJoin(users, eq(users.id, tickets.userId))
    .where(and(...conds))
    .orderBy(asc(users.name))
    .limit(1000);
  return rows;
}

/** Tabel peserta kelas: status, kelompok, mentor, jumlah karya kelas. */
export async function pesertaKelas(classId: string, opts: { q?: string } = {}) {
  const conds = [eq(enrollments.classId, classId)];
  const q = opts.q?.trim();
  if (q) conds.push(ilike(users.name, `%${q}%`));
  const mentor = sql<string | null>`(select m.name from ${users} m where m.id = ${groups.mentorId})`;
  return db
    .select({
      id: enrollments.id,
      name: users.name,
      city: users.city,
      status: enrollments.status,
      group: groups.name,
      mentor,
      karya: sql<number>`(select count(*)::int from ${works} w where w.enrollment_id = ${enrollments.id})`,
      joinedAt: enrollments.createdAt,
    })
    .from(enrollments)
    .innerJoin(users, eq(users.id, enrollments.userId))
    .leftJoin(groups, eq(groups.id, enrollments.groupId))
    .where(and(...conds))
    .orderBy(asc(groups.name), asc(users.name))
    .limit(1000);
}

export const KAPASITAS_MENTOR_BAWAAN = program.defaultMentorCapacity;
