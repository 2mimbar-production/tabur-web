import "server-only";
import { and, asc, count, desc, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { db, type Tx } from "@/db";
import {
  channelMembers,
  channels,
  classes,
  enrollments,
  groupCuration,
  groups,
  seminars,
  tickets,
  users,
  type User,
} from "@/db/schema";
import { k } from "@/content/kamus";
import { program } from "@/config/program";
import { BIDANG_PEKERJAAN, KUNCI_PEKERJAAN } from "@/config/isian-tiket";
import { track } from "@/lib/analytics";
import { notify, notifyMany } from "@/features/notifikasi/notify";
import { usulkanKelompok } from "./usulan-kelompok";

const e = k.host.kelompok.errors;

export class KelompokError extends Error {}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const kapasitas = (c: { mentorCapacity: number | null }) => c.mentorCapacity ?? program.defaultMentorCapacity;

function cekFokus(focus: string | null | undefined) {
  const f = focus?.trim() || null;
  if (f && !(BIDANG_PEKERJAAN as readonly string[]).includes(f)) throw new KelompokError(e.fokusTidakDikenal);
  return f;
}

async function cekMentor(mentorId: string, tx: Tx | typeof db = db) {
  if (!UUID.test(mentorId)) throw new KelompokError(e.bukanMentor);
  const [m] = await tx.select().from(users).where(eq(users.id, mentorId)).limit(1);
  if (!m || m.role !== "mentor") throw new KelompokError(e.bukanMentor);
  return m;
}

async function ambilKelas(classId: string) {
  if (!UUID.test(classId)) return null;
  const [c] = await db.select().from(classes).where(eq(classes.id, classId)).limit(1);
  return c ?? null;
}

// ── Baca ──────────────────────────────────────────────

/** Tab Kelompok: semua kelas dengan jumlah peserta, kelompok, dan yang belum berkelompok. */
export async function kelasKelompok() {
  return db
    .select({
      id: classes.id,
      title: classes.title,
      cycleNo: classes.cycleNo,
      status: classes.status,
      phase: classes.phase,
      phaseStartedAt: classes.phaseStartedAt,
      peserta: sql<number>`(select count(*)::int from ${enrollments} e where e.class_id = "classes"."id")`,
      kelompok: sql<number>`(select count(*)::int from ${groups} g where g.class_id = "classes"."id")`,
      belum: sql<number>`(select count(*)::int from ${enrollments} e where e.class_id = "classes"."id" and e.group_id is null)`,
    })
    .from(classes)
    .orderBy(desc(classes.cycleNo));
}

/** Jumlah petani belum berkelompok di kelas yang belum selesai (untuk peringatan di dashboard host). */
export async function jumlahBelumBerkelompok() {
  const [r] = await db
    .select({ n: count() })
    .from(enrollments)
    .innerJoin(classes, eq(classes.id, enrollments.classId))
    .where(and(isNull(enrollments.groupId), ne(classes.status, "selesai")));
  return r?.n ?? 0;
}

/** Semua akun bermentor dengan jumlah kelompok aktif yang sedang dipegang. */
export async function daftarMentor() {
  return db
    .select({
      id: users.id,
      name: users.name,
      memegang: sql<number>`(select count(*)::int from ${groups} g join ${classes} c on c.id = g.class_id
        where g.mentor_id = "users"."id" and c.status <> 'selesai')`,
    })
    .from(users)
    .where(eq(users.role, "mentor"))
    .orderBy(asc(users.name));
}

/**
 * Bidang pekerjaan peserta kelas, diambil dari jawaban tiket: tiket seminar yang terhubung ke kelas ini,
 * atau tiket terbaru bila tidak ada.
 */
async function bidangPeserta(classId: string, userIds: string[]) {
  const out = new Map<string, string | null>();
  if (userIds.length === 0) return out;
  const rows = await db
    .select({
      userId: tickets.userId,
      answers: tickets.answers,
      terhubung: sql<boolean>`${seminars.classId} = ${classId}`,
      createdAt: tickets.createdAt,
    })
    .from(tickets)
    .innerJoin(seminars, eq(seminars.id, tickets.seminarId))
    .where(inArray(tickets.userId, userIds))
    .orderBy(desc(sql`${seminars.classId} = ${classId}`), desc(tickets.createdAt));
  for (const r of rows) {
    if (out.has(r.userId)) continue;
    const v = r.answers?.[KUNCI_PEKERJAAN];
    out.set(r.userId, typeof v === "string" && v ? v : null);
  }
  return out;
}

/** Halaman kelompok per kelas: kelompok, peserta, usulan pembagian, dan sebaran bidang. */
export async function dataKelompok(classId: string) {
  const c = await ambilKelas(classId);
  if (!c) return null;
  const cap = kapasitas(c);
  const [gs, peserta] = await Promise.all([
    db
      .select({
        id: groups.id,
        name: groups.name,
        focus: groups.focus,
        mentorId: groups.mentorId,
        mentor: users.name,
        kurasi: groupCuration.status,
        createdAt: groups.createdAt,
      })
      .from(groups)
      .innerJoin(users, eq(users.id, groups.mentorId))
      .leftJoin(groupCuration, eq(groupCuration.groupId, groups.id))
      .where(eq(groups.classId, c.id))
      .orderBy(asc(groups.createdAt), asc(groups.name)),
    db
      .select({
        id: enrollments.id,
        userId: users.id,
        name: users.name,
        city: users.city,
        status: enrollments.status,
        groupId: enrollments.groupId,
      })
      .from(enrollments)
      .innerJoin(users, eq(users.id, enrollments.userId))
      .where(eq(enrollments.classId, c.id))
      .orderBy(asc(users.name)),
  ]);
  const bidang = await bidangPeserta(
    c.id,
    peserta.map((p) => p.userId),
  );
  const rows = peserta.map((p) => ({ ...p, bidang: bidang.get(p.userId) ?? null }));
  const kelompok = gs.map((g) => {
    const anggota = rows.filter((r) => r.groupId === g.id);
    return {
      ...g,
      kurasi: g.kurasi ?? "berjalan",
      anggota: anggota.length,
      terkunci: !!g.kurasi && g.kurasi !== "berjalan",
    };
  });
  const usulan = usulkanKelompok(
    kelompok.map((g) => ({
      id: g.id,
      focus: g.focus,
      terkunci: g.terkunci,
      bidangAnggota: rows.filter((r) => r.groupId === g.id).map((r) => r.bidang),
    })),
    rows.filter((r) => !r.groupId).map((r) => ({ id: r.id, bidang: r.bidang })),
    cap,
  );
  const sebaran = new Map<string, { belum: number; sudah: number }>();
  for (const r of rows) {
    const key = r.bidang ?? "";
    const v = sebaran.get(key) ?? { belum: 0, sudah: 0 };
    if (r.groupId) v.sudah++;
    else v.belum++;
    sebaran.set(key, v);
  }
  return {
    kelas: c,
    kapasitas: cap,
    kelompok,
    peserta: rows.map((r) => ({ ...r, usulan: r.groupId ? null : (usulan.get(r.id) ?? null) })),
    sebaran: [...sebaran.entries()]
      .map(([b, v]) => ({ bidang: b || null, ...v }))
      .sort((a, b) => b.belum + b.sudah - (a.belum + a.sudah)),
  };
}

// ── Kanal obrolan ─────────────────────────────────────

async function kanalGrup(groupId: string, tx: Tx) {
  const [gc] = await tx
    .select()
    .from(channels)
    .where(and(eq(channels.groupId, groupId), eq(channels.kind, "group")))
    .limit(1);
  return gc ?? null;
}

async function kanalForum(classId: string, tx: Tx) {
  const [f] = await tx
    .select()
    .from(channels)
    .where(and(eq(channels.classId, classId), eq(channels.kind, "forum")))
    .limit(1);
  return f ?? null;
}

/** DM petani ↔ mentor di kelas ini (satu per petani per kelas; ikut berpindah bersama petani). */
async function dmPetani(classId: string, userId: string, tx: Tx) {
  const [r] = await tx
    .select({ ch: channels })
    .from(channels)
    .innerJoin(channelMembers, eq(channelMembers.channelId, channels.id))
    .where(and(eq(channels.classId, classId), eq(channels.kind, "dm"), eq(channelMembers.userId, userId)))
    .orderBy(asc(channels.createdAt))
    .limit(1);
  return r?.ch ?? null;
}

/**
 * Pindahkan keanggotaan kanal petani dari kelompok lama ke kelompok baru (null = keluar dari kelompok).
 * Grup lama ditinggalkan, grup baru dimasuki, DM tetap satu dan mentornya diganti.
 * TODO(produser): riwayat DM ikut terbaca mentor baru. Bila perlu dirahasiakan, buat DM baru saja.
 */
async function pindahKanal(
  tx: Tx,
  p: { classId: string; userId: string; name: string },
  lama: { id: string; mentorId: string } | null,
  baru: { id: string; mentorId: string } | null,
) {
  if (lama) {
    const gc = await kanalGrup(lama.id, tx);
    if (gc)
      await tx
        .delete(channelMembers)
        .where(and(eq(channelMembers.channelId, gc.id), eq(channelMembers.userId, p.userId)));
  }
  const dm = await dmPetani(p.classId, p.userId, tx);
  if (dm) {
    await tx
      .delete(channelMembers)
      .where(and(eq(channelMembers.channelId, dm.id), ne(channelMembers.userId, p.userId)));
    await tx
      .update(channels)
      .set({ groupId: baru?.id ?? null })
      .where(eq(channels.id, dm.id));
  }
  if (!baru) return;
  const gc = await kanalGrup(baru.id, tx);
  const rows: { channelId: string; userId: string; role: string }[] = [];
  if (gc) rows.push({ channelId: gc.id, userId: p.userId, role: "anggota" });
  const dmId =
    dm?.id ??
    (
      await tx
        .insert(channels)
        .values({ kind: "dm", name: p.name, classId: p.classId, groupId: baru.id })
        .returning({ id: channels.id })
    )[0]!.id;
  rows.push(
    { channelId: dmId, userId: p.userId, role: "anggota" },
    { channelId: dmId, userId: baru.mentorId, role: "mentor" },
  );
  await tx.insert(channelMembers).values(rows).onConflictDoNothing();
}

// ── Ubah ──────────────────────────────────────────────

export type InputKelompok = { name: string; mentorId: string; focus?: string | null };

export async function buatKelompok(host: User, classId: string, input: InputKelompok) {
  const c = await ambilKelas(classId);
  if (!c) throw new KelompokError(e.kelasTidakAda);
  const name = input.name.trim();
  if (!name) throw new KelompokError(e.namaKosong);
  const focus = cekFokus(input.focus);
  const mentor = await cekMentor(input.mentorId);
  const g = await db.transaction(async (tx) => {
    const [g] = await tx.insert(groups).values({ classId: c.id, mentorId: mentor.id, name, focus }).returning();
    const [gc] = await tx.insert(channels).values({ kind: "group", name, classId: c.id, groupId: g!.id }).returning();
    await tx.insert(channelMembers).values({ channelId: gc!.id, userId: mentor.id, role: "pemilik" });
    const forum = await kanalForum(c.id, tx);
    if (forum)
      await tx
        .insert(channelMembers)
        .values({ channelId: forum.id, userId: mentor.id, role: "mentor" })
        .onConflictDoNothing();
    await notify(mentor.id, { ...k.notif.jadiMentor(name, c.title), url: "/mentor" }, tx);
    await track("group.created", { groupId: g!.id, classId: c.id, mentorId: mentor.id, focus }, host.id, tx);
    return g!;
  });
  return g;
}

/** Ubah nama, bidang fokus, atau mentor. Mengganti mentor memindahkan grup dan DM anggota ke mentor baru. */
export async function ubahKelompok(host: User, groupId: string, input: InputKelompok) {
  if (!UUID.test(groupId)) throw new KelompokError(e.tidakAda);
  const name = input.name.trim();
  if (!name) throw new KelompokError(e.namaKosong);
  const focus = cekFokus(input.focus);
  return db.transaction(async (tx) => {
    const [g] = await tx.select().from(groups).where(eq(groups.id, groupId)).for("update").limit(1);
    if (!g) throw new KelompokError(e.tidakAda);
    const gantiMentor = input.mentorId !== g.mentorId;
    const mentor = gantiMentor ? await cekMentor(input.mentorId, tx) : null;
    await tx
      .update(groups)
      .set({ name, focus, mentorId: mentor?.id ?? g.mentorId })
      .where(eq(groups.id, g.id));
    const gc = await kanalGrup(g.id, tx);
    if (gc && gc.name !== name) await tx.update(channels).set({ name }).where(eq(channels.id, gc.id));
    if (mentor) {
      if (gc) {
        await tx
          .delete(channelMembers)
          .where(and(eq(channelMembers.channelId, gc.id), eq(channelMembers.userId, g.mentorId)));
        await tx
          .insert(channelMembers)
          .values({ channelId: gc.id, userId: mentor.id, role: "pemilik" })
          .onConflictDoUpdate({ target: [channelMembers.channelId, channelMembers.userId], set: { role: "pemilik" } });
      }
      // DM anggota: mentor lama keluar, mentor baru masuk (riwayat ikut, lihat TODO di pindahKanal).
      const dms = await tx
        .select({ id: channels.id })
        .from(channels)
        .where(and(eq(channels.groupId, g.id), eq(channels.kind, "dm")));
      if (dms.length) {
        const ids = dms.map((d) => d.id);
        await tx
          .delete(channelMembers)
          .where(and(inArray(channelMembers.channelId, ids), eq(channelMembers.userId, g.mentorId)));
        await tx
          .insert(channelMembers)
          .values(ids.map((channelId) => ({ channelId, userId: mentor.id, role: "mentor" })))
          .onConflictDoNothing();
      }
      const forum = await kanalForum(g.classId, tx);
      if (forum)
        await tx
          .insert(channelMembers)
          .values({ channelId: forum.id, userId: mentor.id, role: "mentor" })
          .onConflictDoNothing();
      const [c] = await tx.select().from(classes).where(eq(classes.id, g.classId)).limit(1);
      const anggota = await tx
        .select({ userId: enrollments.userId })
        .from(enrollments)
        .where(and(eq(enrollments.groupId, g.id), eq(enrollments.status, "terbuka")));
      await notifyMany(
        anggota.map((a) => a.userId),
        { ...k.notif.mentorBaru(name, mentor.name), url: "/chat" },
        tx,
      );
      await notify(mentor.id, { ...k.notif.jadiMentor(name, c?.title ?? ""), url: "/mentor" }, tx);
      await track("group.mentor_changed", { groupId: g.id, from: g.mentorId, to: mentor.id }, host.id, tx);
    } else {
      await track("group.updated", { groupId: g.id }, host.id, tx);
    }
    return { id: g.id };
  });
}

/** Hapus kelompok yang tidak punya anggota (grup obrolannya ikut terhapus). */
export async function hapusKelompok(host: User, groupId: string) {
  if (!UUID.test(groupId)) throw new KelompokError(e.tidakAda);
  const [g] = await db.select().from(groups).where(eq(groups.id, groupId)).limit(1);
  if (!g) throw new KelompokError(e.tidakAda);
  const [n] = await db.select({ n: count() }).from(enrollments).where(eq(enrollments.groupId, g.id));
  if ((n?.n ?? 0) > 0) throw new KelompokError(e.masihAdaAnggota(n!.n));
  await db.delete(groups).where(eq(groups.id, g.id));
  await track("group.deleted", { groupId: g.id, classId: g.classId }, host.id);
}

/**
 * Simpan pembagian peserta: daftar (enrollment → kelompok | null). Hanya yang berubah diproses.
 * Ditolak bila kelompok asal/tujuan sudah dikirim ke pengampu, atau kelompok tujuan melebihi kapasitas.
 */
export async function terapkanPembagian(
  host: User,
  classId: string,
  pembagian: { enrollmentId: string; groupId: string | null }[],
) {
  const c = await ambilKelas(classId);
  if (!c) throw new KelompokError(e.kelasTidakAda);
  const cap = kapasitas(c);
  return db.transaction(async (tx) => {
    // Kunci baris kelompok kelas ini supaya dua host yang menyimpan bersamaan tidak melewati kapasitas.
    const gs = await tx.select().from(groups).where(eq(groups.classId, c.id)).for("update");
    const byId = new Map(gs.map((g) => [g.id, g]));
    const ids = pembagian.map((p) => p.enrollmentId).filter((id) => UUID.test(id));
    if (ids.length !== pembagian.length) throw new KelompokError(e.bukanPesertaKelas);
    const ens = ids.length
      ? await tx
          .select({ e: enrollments, name: users.name })
          .from(enrollments)
          .innerJoin(users, eq(users.id, enrollments.userId))
          .where(inArray(enrollments.id, ids))
          .for("update", { of: enrollments })
      : [];
    const enById = new Map(ens.map((r) => [r.e.id, r]));
    const ubah = [];
    for (const p of pembagian) {
      const r = enById.get(p.enrollmentId);
      if (!r || r.e.classId !== c.id) throw new KelompokError(e.bukanPesertaKelas);
      const tujuan = p.groupId || null;
      if (tujuan && !byId.has(tujuan)) throw new KelompokError(e.tidakAda);
      if (tujuan === r.e.groupId) continue;
      ubah.push({ r, dari: r.e.groupId, ke: tujuan });
    }
    if (ubah.length === 0) return { dipindah: 0 };

    const terkait = [...new Set(ubah.flatMap((u) => [u.dari, u.ke]).filter((x): x is string => !!x))];
    const kur = await tx
      .select({ groupId: groupCuration.groupId, status: groupCuration.status })
      .from(groupCuration)
      .where(inArray(groupCuration.groupId, terkait));
    for (const kc of kur) if (kc.status !== "berjalan") throw new KelompokError(e.terkunci(byId.get(kc.groupId)!.name));

    const muat = new Map<string, number>();
    const hitung = await tx
      .select({ groupId: enrollments.groupId, n: count() })
      .from(enrollments)
      .where(eq(enrollments.classId, c.id))
      .groupBy(enrollments.groupId);
    for (const h of hitung) if (h.groupId) muat.set(h.groupId, h.n);
    for (const u of ubah) {
      if (u.dari) muat.set(u.dari, (muat.get(u.dari) ?? 0) - 1);
      if (u.ke) muat.set(u.ke, (muat.get(u.ke) ?? 0) + 1);
    }
    for (const [gid, n] of muat)
      if (n > cap && terkait.includes(gid)) throw new KelompokError(e.penuh(byId.get(gid)!.name, cap));

    for (const u of ubah) {
      await tx.update(enrollments).set({ groupId: u.ke }).where(eq(enrollments.id, u.r.e.id));
      // Peserta yang masih menunggu Kursi Hikmah baru masuk kanal saat kelasnya terbuka.
      if (u.r.e.status !== "terbuka") continue;
      const lama = u.dari ? byId.get(u.dari)! : null;
      const baru = u.ke ? byId.get(u.ke)! : null;
      await pindahKanal(tx, { classId: c.id, userId: u.r.e.userId, name: u.r.name }, lama, baru);
      if (baru) {
        const [m] = await tx.select({ name: users.name }).from(users).where(eq(users.id, baru.mentorId)).limit(1);
        await notify(u.r.e.userId, { ...k.notif.masukKelompok(baru.name, m?.name ?? ""), url: "/chat" }, tx);
      }
    }
    await track(
      "group.members_assigned",
      { classId: c.id, moves: ubah.map((u) => ({ enrollmentId: u.r.e.id, from: u.dari, to: u.ke })) },
      host.id,
      tx,
    );
    return { dipindah: ubah.length };
  });
}

/** Kelompok aktif (kelas belum selesai) yang dipegang mentor ini; dipakai saat owner mengubah peran. */
export async function kelompokAktifMentor(mentorId: string) {
  return db
    .select({ name: groups.name, kelas: classes.title })
    .from(groups)
    .innerJoin(classes, eq(classes.id, groups.classId))
    .where(and(eq(groups.mentorId, mentorId), ne(classes.status, "selesai")));
}
