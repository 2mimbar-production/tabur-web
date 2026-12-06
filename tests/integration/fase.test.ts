import { beforeAll, describe, expect, it } from "vitest";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import * as s from "@/db/schema";
import { resetDemo } from "@/features/demo/seed";
import { k } from "@/content/kamus";
import { listMessages, postMessage } from "@/features/chat/service";
import { getClassBySlug } from "@/features/kelas/service";
import { lanjutFase, mundurFase, panelFase, penyelesaianFase } from "@/features/kelas/fase";
import { decideClass, sendToPengampu } from "@/features/kurasi/service";

const noDb = process.env.TABUR_NO_TEST_DB === "1";
const user = async (username: string) => (await db.select().from(s.users).where(eq(s.users.username, username)))[0]!;
const kelas = async () => (await getClassBySlug("indahkan-lukamu"))!;
const setFase = async (classId: string, phase: s.ClassPhase) =>
  db.update(s.classes).set({ phase }).where(eq(s.classes.id, classId));

async function kanal(classId: string, kind: "forum" | "group" | "dm", userId?: string) {
  const q = db
    .select({ id: s.channels.id })
    .from(s.channels)
    .innerJoin(s.channelMembers, eq(s.channelMembers.channelId, s.channels.id))
    .where(
      and(
        eq(s.channels.classId, classId),
        eq(s.channels.kind, kind),
        userId ? eq(s.channelMembers.userId, userId) : undefined,
      ),
    )
    .limit(1);
  return (await q)[0]!.id;
}

describe.skipIf(noDb)("fase kelas (keputusan #104)", () => {
  beforeAll(async () => {
    await resetDemo(db as never);
  });

  it("seed: kelas contoh di fase kurasi dengan riwayat; perintis sudah panen", async () => {
    const c = await kelas();
    expect(c.phase).toBe("kurasi");
    const panel = (await panelFase(c.id))!;
    expect(panel.ke).toBe("panen");
    expect(panel.riwayat.length).toBeGreaterThanOrEqual(6);
    expect((await getClassBySlug("siklus-perintis"))!.phase).toBe("panen");
    // Patokan 8 pekan dihitung sejak Perkenalan dibuka (seed: 30 hari lalu → pekan ke-5)
    expect(panel.pekan).toEqual({ pekan: 5, patokan: 8 });
  });

  it("penyelesaian fase per kelompok sebagai dasar host lanjut atau menahan (keputusan #108)", async () => {
    const c = await kelas();
    // Kurasi: selesai = semua karya kelasnya sudah diperiksa. Kelompok 2 & 3 sudah, Kelompok 1 belum.
    const p = (await penyelesaianFase(c.id, "kurasi"))!;
    expect(p.total).toBe(p.kelompok.reduce((a, g) => a + g.total, 0));
    const k1 = p.kelompok.find((g) => g.name === "Kelompok 1")!;
    expect(k1.selesai).toBeLessThan(k1.total);
    expect(p.persen).toBe(Math.round((p.selesai / p.total) * 100));
    // Menulis: selesai = sudah mengirim karya (lebih banyak dari kurasi)
    const m = (await penyelesaianFase(c.id, "menulis"))!;
    expect(m.selesai).toBeGreaterThanOrEqual(p.selesai);
    // Ide: semua peserta seed sudah mengirim ide
    const ide = (await penyelesaianFase(c.id, "ide"))!;
    expect(ide.selesai).toBe(ide.total);
    expect(await penyelesaianFase(c.id, "panen")).toBeNull();
  });

  it("host mundur satu fase (tercatat, tanpa pengumuman) lalu lanjut lagi (dengan pengumuman otomatis)", async () => {
    const host = await user("host");
    const c = await kelas();
    const forum = await kanal(c.id, "forum");
    const sebelum = await db.select().from(s.messages).where(eq(s.messages.channelId, forum));

    expect(await mundurFase(host, c.id)).toBe("menulis");
    const [log] = await db
      .select()
      .from(s.classPhaseLog)
      .where(eq(s.classPhaseLog.classId, c.id))
      .orderBy(desc(s.classPhaseLog.createdAt))
      .limit(1);
    expect(log).toMatchObject({ from: "kurasi", to: "menulis", backward: true, actorId: host.id });
    expect(await db.select().from(s.messages).where(eq(s.messages.channelId, forum))).toHaveLength(sebelum.length);

    expect(await lanjutFase(host, c.id)).toBe("kurasi");
    const pesan = await db
      .select()
      .from(s.messages)
      .where(and(eq(s.messages.channelId, forum), eq(s.messages.announcement, true)))
      .orderBy(desc(s.messages.createdAt))
      .limit(1);
    expect(pesan[0]?.body).toBe(k.fase.pengumuman.kurasi(c.title));
    expect(pesan[0]?.pinned).toBe(true);
  });

  it("panen tidak bisa lewat host; kirim & tetapkan hanya saat kurasi", async () => {
    const host = await user("host");
    const hasan = await user("mentor-hasan");
    const pengampu = await user("pengampu");
    const c = await kelas();
    await expect(lanjutFase(host, c.id)).rejects.toThrow(k.fase.errors.panenLewatPengampu);

    await setFase(c.id, "menulis");
    const [g] = await db.select().from(s.groups).where(eq(s.groups.mentorId, hasan.id)).limit(1);
    await expect(sendToPengampu(hasan, g!.id)).rejects.toThrow(k.fase.errors.bukanKurasi);
    await expect(decideClass(pengampu, c.id)).rejects.toThrow(k.fase.errors.bukanKurasi);
    await setFase(c.id, "kurasi");
  });

  it("daftar periksa: tidak bisa membuka Perkenalan bila ada petani belum berkelompok", async () => {
    const host = await user("host");
    const c = await kelas();
    await setFase(c.id, "persiapan");
    await expect(mundurFase(host, c.id)).rejects.toThrow(k.fase.errors.sudahAwal);

    const [e] = await db
      .select()
      .from(s.enrollments)
      .where(and(eq(s.enrollments.classId, c.id), eq(s.enrollments.status, "terbuka")))
      .limit(1);
    await db.update(s.enrollments).set({ groupId: null }).where(eq(s.enrollments.id, e!.id));
    const panel = (await panelFase(c.id))!;
    expect(panel.cek.find((x) => x.wajib && !x.ok)).toBeTruthy();
    await expect(lanjutFase(host, c.id)).rejects.toThrow(k.fase.errors.belumSiap);

    await db.update(s.enrollments).set({ groupId: e!.groupId }).where(eq(s.enrollments.id, e!.id));
    const sisa = await db
      .select()
      .from(s.enrollments)
      .where(and(eq(s.enrollments.classId, c.id), isNull(s.enrollments.groupId)));
    // Petani yang belum berkelompok di seed (bila ada) dimasukkan dulu agar daftar periksa hijau.
    for (const x of sisa) await db.update(s.enrollments).set({ groupId: e!.groupId }).where(eq(s.enrollments.id, x.id));
    expect(await lanjutFase(host, c.id)).toBe("perkenalan");
  });

  it("fase Mendengarkan materi: forum & grup hanya-baca bagi petani, DM tetap terbuka; mentor tetap bisa menulis", async () => {
    const c = await kelas();
    await setFase(c.id, "materi");
    const nadia = await user("nadia");
    const forum = await kanal(c.id, "forum", nadia.id);
    const grup = await kanal(c.id, "group", nadia.id);
    const dm = await kanal(c.id, "dm", nadia.id);

    const v = await listMessages(nadia, forum);
    expect(v.access.write).toBe(false);
    expect(v.access.hanyaBacaFase).toBe(k.fase.nama.materi);
    await expect(postMessage(nadia, forum, "halo")).rejects.toThrow();
    await expect(postMessage(nadia, grup, "halo")).rejects.toThrow();
    await expect(postMessage(nadia, dm, "Ustadz, saya mau bertanya")).resolves.toBeTruthy();

    const [g] = await db
      .select({ mentorId: s.groups.mentorId })
      .from(s.groups)
      .innerJoin(s.enrollments, eq(s.enrollments.groupId, s.groups.id))
      .where(eq(s.enrollments.userId, nadia.id))
      .limit(1);
    const mentor = (await db.select().from(s.users).where(eq(s.users.id, g!.mentorId)))[0]!;
    await expect(postMessage(mentor, grup, "Jangan lupa tonton video 3 ya")).resolves.toBeTruthy();

    await setFase(c.id, "ide");
    await expect(postMessage(nadia, forum, "Alhamdulillah")).resolves.toBeTruthy();
    await setFase(c.id, "kurasi");
  });
});
