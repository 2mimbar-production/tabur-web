import { beforeAll, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import * as s from "@/db/schema";
import { resetDemo } from "@/features/demo/seed";
import { usulkanKelompok } from "@/features/host/usulan-kelompok";
import {
  KelompokError,
  buatKelompok,
  dataKelompok,
  daftarMentor,
  hapusKelompok,
  jumlahBelumBerkelompok,
  kelasKelompok,
  terapkanPembagian,
  ubahKelompok,
} from "@/features/host/kelompok";
import { setRole } from "@/features/owner/admin";
import { listChannels, postMessage } from "@/features/chat/service";
import { getClassBySlug, markEnrollmentOpen } from "@/features/kelas/service";
import { BIDANG_PEKERJAAN } from "@/config/isian-tiket";

const noDb = process.env.TABUR_NO_TEST_DB === "1";
const user = async (username: string) => (await db.select().from(s.users).where(eq(s.users.username, username)))[0]!;
const [PEND, KES, EKO] = BIDANG_PEKERJAAN;

describe("usulan kelompok (tanpa basis data)", () => {
  it("fokus bidang menang, lalu rumpun bidang yang sama, lalu yang paling lengang; kapasitas dan kunci dihormati", () => {
    const hasil = usulkanKelompok(
      [
        { id: "A", focus: KES!, bidangAnggota: [] },
        { id: "B", focus: null, bidangAnggota: [PEND!, PEND!] },
        { id: "C", focus: null, bidangAnggota: [] },
        { id: "D", focus: null, bidangAnggota: [], terkunci: true },
      ],
      [
        { id: "p1", bidang: KES! },
        { id: "p2", bidang: PEND! },
        { id: "p3", bidang: EKO! },
        { id: "p4", bidang: EKO! },
        { id: "p5", bidang: null },
      ],
      3,
    );
    expect(hasil.get("p1")).toBe("A");
    expect(hasil.get("p2")).toBe("B");
    // Ekonomi berkumpul di kelompok kosong tanpa fokus, bukan di kelompok berfokus Kesehatan atau terkunci
    expect(hasil.get("p3")).toBe("C");
    expect(hasil.get("p4")).toBe("C");
    expect([...hasil.values()]).not.toContain("D");
    // B penuh (3) setelah p2; tanpa bidang → kelompok lengang selain yang berfokus lain bila masih ada
    expect(hasil.get("p5")).toBe("C");
  });

  it("semua penuh → tidak ada usulan", () => {
    const h = usulkanKelompok([{ id: "A", focus: null, bidangAnggota: [PEND!] }], [{ id: "p", bidang: PEND! }], 1);
    expect(h.get("p")).toBeNull();
  });
});

describe.skipIf(noDb)("kelompok mentor (basis data uji)", () => {
  beforeAll(async () => {
    await resetDemo(db as never);
    // Seed menaruh Kelompok 2 dan 3 dalam keadaan sudah dikirim ke pengampu; buka lagi untuk tes pembagian.
    await db.update(s.groupCuration).set({ status: "berjalan", sentAt: null });
  });

  it("petani yang terbuka tanpa kelompok masuk daftar belum berkelompok; host menempatkan → grup + DM + notifikasi", async () => {
    const host = await user("host");
    const ahmad = await user("ahmad");
    const c = (await getClassBySlug("indahkan-lukamu"))!;
    const [en] = await db
      .insert(s.enrollments)
      .values({ classId: c.id, userId: ahmad.id, status: "menunggu_kh" })
      .returning();
    await markEnrollmentOpen(en!.id, { khEnrollmentId: "kh_uji_ahmad" }, "manual");
    let [e] = await db.select().from(s.enrollments).where(eq(s.enrollments.id, en!.id));
    expect(e?.groupId).toBeNull();
    let ch = await db.select().from(s.channelMembers).where(eq(s.channelMembers.userId, ahmad.id));
    expect(ch).toHaveLength(2); // forum + Meja mentor

    const ringkas = (await kelasKelompok()).find((x) => x.id === c.id)!;
    expect(ringkas.belum).toBe(1);
    expect(ringkas.kelompok).toBe(3);
    expect(await jumlahBelumBerkelompok()).toBe(1);
    const mentors = await daftarMentor();
    expect(mentors.find((m) => m.name === "Mentor Hasan")?.memegang).toBe(1);
    const d = (await dataKelompok(c.id))!;
    const baris = d.peserta.find((p) => p.id === en!.id)!;
    expect(baris.groupId).toBeNull();
    const k1 = d.kelompok.find((g) => g.name === "Kelompok 1")!;
    expect(k1.focus).toBe(PEND);

    await expect(terapkanPembagian(host, c.id, [{ enrollmentId: en!.id, groupId: k1.id }])).resolves.toEqual({
      dipindah: 1,
    });
    [e] = await db.select().from(s.enrollments).where(eq(s.enrollments.id, en!.id));
    expect(e?.groupId).toBe(k1.id);
    ch = await db.select().from(s.channelMembers).where(eq(s.channelMembers.userId, ahmad.id));
    expect(ch).toHaveLength(4); // forum + Meja mentor + grup + DM
    const notif = await db.select().from(s.notifications).where(eq(s.notifications.userId, ahmad.id));
    expect(notif.some((n) => n.title === "Kelompokmu sudah ada")).toBe(true);
    // Simpan ulang tanpa perubahan = 0
    expect((await terapkanPembagian(host, c.id, [{ enrollmentId: en!.id, groupId: k1.id }])).dipindah).toBe(0);
  });

  it("pindah kelompok: grup lama ditinggal, DM tetap satu dan mentornya berganti", async () => {
    const host = await user("host");
    const ahmad = await user("ahmad");
    const hasan = await user("mentor-hasan");
    const zahra = await user("mentor-zahra");
    const c = (await getClassBySlug("indahkan-lukamu"))!;
    const d = (await dataKelompok(c.id))!;
    const k2 = d.kelompok.find((g) => g.name === "Kelompok 2")!;
    const en = d.peserta.find((p) => p.userId === ahmad.id)!;
    await terapkanPembagian(host, c.id, [{ enrollmentId: en.id, groupId: k2.id }]);
    const dms = await db
      .select({ id: s.channels.id, groupId: s.channels.groupId })
      .from(s.channels)
      .innerJoin(s.channelMembers, eq(s.channelMembers.channelId, s.channels.id))
      .where(and(eq(s.channels.kind, "dm"), eq(s.channelMembers.userId, ahmad.id)));
    expect(dms).toHaveLength(1);
    expect(dms[0]!.groupId).toBe(k2.id);
    const anggotaDm = await db.select().from(s.channelMembers).where(eq(s.channelMembers.channelId, dms[0]!.id));
    expect(anggotaDm.map((m) => m.userId).sort()).toEqual([ahmad.id, zahra.id].sort());
    expect(anggotaDm.some((m) => m.userId === hasan.id)).toBe(false);
    const kanalAhmad = (await listChannels(ahmad)).map((x) => x.kind).sort();
    expect(kanalAhmad).toEqual(["dm", "forum", "group", "meja"]);
  });

  it("kapasitas, kelas lain, dan kelompok yang sudah dikirim ke pengampu ditolak", async () => {
    const host = await user("host");
    const c = (await getClassBySlug("indahkan-lukamu"))!;
    const capAsli = c.mentorCapacity;
    await db.update(s.classes).set({ mentorCapacity: 1 }).where(eq(s.classes.id, c.id));
    const d = (await dataKelompok(c.id))!;
    const k3 = d.kelompok.find((g) => g.name === "Kelompok 3")!;
    const bukanK3 = d.peserta.find((p) => p.groupId && p.groupId !== k3.id)!;
    await expect(terapkanPembagian(host, c.id, [{ enrollmentId: bukanK3.id, groupId: k3.id }])).rejects.toThrow(
      /melebihi 1 petani/,
    );
    await db.update(s.classes).set({ mentorCapacity: capAsli }).where(eq(s.classes.id, c.id));
    await expect(
      terapkanPembagian(host, c.id, [{ enrollmentId: "00000000-0000-0000-0000-000000000000", groupId: k3.id }]),
    ).rejects.toThrow(KelompokError);
    await db
      .insert(s.groupCuration)
      .values({ groupId: k3.id, status: "dikirim_mentor" })
      .onConflictDoUpdate({
        target: s.groupCuration.groupId,
        set: { status: "dikirim_mentor" },
      });
    await expect(terapkanPembagian(host, c.id, [{ enrollmentId: bukanK3.id, groupId: k3.id }])).rejects.toThrow(
      /sudah dikirim ke pengampu/,
    );
    await db.update(s.groupCuration).set({ status: "berjalan" }).where(eq(s.groupCuration.groupId, k3.id));
  });

  it("buat kelompok baru, ganti mentor memindahkan grup & DM; mentor lama kehilangan hak; hapus hanya bila kosong", async () => {
    const host = await user("host");
    const owner = await user("owner");
    const hasan = await user("mentor-hasan");
    const yusuf = await user("mentor-yusuf");
    const ahmad = await user("ahmad");
    const c = (await getClassBySlug("indahkan-lukamu"))!;
    await expect(buatKelompok(host, c.id, { name: "Kelompok Uji", mentorId: ahmad.id })).rejects.toThrow(
      /bukan mentor/,
    );
    await expect(buatKelompok(host, c.id, { name: "X", mentorId: hasan.id, focus: "Astronot" })).rejects.toThrow(
      /fokus/,
    );
    const baru = await buatKelompok(host, c.id, { name: "Kelompok Uji", mentorId: hasan.id, focus: EKO });
    const [gc] = await db
      .select()
      .from(s.channels)
      .where(and(eq(s.channels.groupId, baru.id), eq(s.channels.kind, "group")));
    expect(gc?.name).toBe("Kelompok Uji");

    // Owner tidak bisa menurunkan Yusuf selama masih memegang kelompok aktif
    await expect(setRole(owner, yusuf.id, "petani")).rejects.toThrow(/masih mentor Kelompok 3/);

    // Host mengganti mentor Kelompok 3 ke Hasan
    const d = (await dataKelompok(c.id))!;
    const k3 = d.kelompok.find((g) => g.name === "Kelompok 3")!;
    const anggota = d.peserta.filter((p) => p.groupId === k3.id && p.status === "terbuka");
    expect(anggota.length).toBeGreaterThan(0);
    await ubahKelompok(host, k3.id, { name: "Kelompok 3", mentorId: hasan.id, focus: null });
    const dmK3 = await db
      .select({ id: s.channels.id })
      .from(s.channels)
      .where(and(eq(s.channels.groupId, k3.id), eq(s.channels.kind, "dm")));
    for (const dm of dmK3) {
      const m = await db.select().from(s.channelMembers).where(eq(s.channelMembers.channelId, dm.id));
      expect(m.some((x) => x.userId === hasan.id)).toBe(true);
      expect(m.some((x) => x.userId === yusuf.id)).toBe(false);
    }
    const notifAnggota = await db.select().from(s.notifications).where(eq(s.notifications.userId, anggota[0]!.userId));
    expect(notifAnggota.some((n) => n.title === "Mentor kelompokmu berganti")).toBe(true);

    // Sekarang Yusuf bisa diturunkan; ia tidak lagi menulis di grup lamanya
    await setRole(owner, yusuf.id, "petani");
    const yusufPetani = await user("mentor-yusuf");
    const [grup3] = await db
      .select()
      .from(s.channels)
      .where(and(eq(s.channels.groupId, k3.id), eq(s.channels.kind, "group")));
    await expect(postMessage(yusufPetani, grup3!.id, "masih bisa?")).rejects.toThrow();
    expect((await listChannels(yusufPetani)).some((x) => x.id === grup3!.id)).toBe(false);

    // Hapus: kelompok berisi ditolak, kelompok kosong boleh
    await expect(hapusKelompok(host, k3.id)).rejects.toThrow(/masih punya/);
    await hapusKelompok(host, baru.id);
    expect(await db.select().from(s.groups).where(eq(s.groups.id, baru.id))).toHaveLength(0);
  });
});
