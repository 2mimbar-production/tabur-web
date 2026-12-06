import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import * as s from "@/db/schema";
import { resetDemo } from "@/features/demo/seed";
import { k } from "@/content/kamus";
import { processKhEvent } from "@/features/kelas/webhook";
import { khEventSchema } from "@/integrations/kursi-hikmah";
import { bacaBerkas, jenisBerkas, simpanBerkasKarya } from "@/features/kebun/berkas";
import { writeOutsideClass } from "@/features/kebun/service";
import { listChannels, listMessages, postMessage } from "@/features/chat/service";
import { pastikanKanalKelas } from "@/features/chat/kanal-kelas";
import { getClassBySlug, getEnrollment } from "@/features/kelas/service";
import { loadKhClassroom } from "@/features/kelas/kh-demo-progress";

const noDb = process.env.TABUR_NO_TEST_DB === "1";
const user = async (username: string) => (await db.select().from(s.users).where(eq(s.users.username, username)))[0]!;
const fixture = (n: string) => readFileSync(`tests/fixtures/${n}`);
const kelas = async () => (await getClassBySlug("indahkan-lukamu"))!;
const setFase = async (id: string, phase: s.ClassPhase) =>
  db.update(s.classes).set({ phase }).where(eq(s.classes.id, id));

describe("jenis berkas karya (keputusan #111)", () => {
  it("mengenali dari ekstensi dan isi, menolak yang menyamar", () => {
    expect(jenisBerkas("a.txt", Buffer.from("Halo"))).toBe("txt");
    expect(jenisBerkas("a.pdf", fixture("karya-contoh.pdf"))).toBe("pdf");
    expect(jenisBerkas("a.docx", fixture("karya-contoh.docx"))).toBe("docx");
    expect(jenisBerkas("palsu.pdf", Buffer.from("bukan pdf"))).toBeNull();
    expect(jenisBerkas("palsu.docx", Buffer.from("bukan zip"))).toBeNull();
    expect(jenisBerkas("biner.txt", Buffer.from([0x48, 0x00, 0x49]))).toBeNull();
    expect(jenisBerkas("gambar.png", Buffer.from("x"))).toBeNull();
    expect(jenisBerkas("lama.doc", Buffer.from("x"))).toBeNull();
  });
});

describe.skipIf(noDb)("fase menulis: berkas, ide → karya, Meja mentor", () => {
  beforeAll(async () => {
    await resetDemo(db as never);
  });

  it("unggah: Word dan txt diambil teksnya, PDF hanya lampiran; akses unduh terbatas", async () => {
    const nadia = await user("nadia");
    const docx = await simpanBerkasKarya(nadia, { name: "Sabar.docx", bytes: fixture("karya-contoh.docx") });
    expect(docx.teks).toBe("Sabar yang Indah\n\nKarya contoh dari berkas Word.");
    const txt = await simpanBerkasKarya(nadia, { name: "c.txt", bytes: Buffer.from("﻿Baris 1\r\nBaris 2\r\n") });
    expect(txt.teks).toBe("Baris 1\nBaris 2");
    const pdf = await simpanBerkasKarya(nadia, { name: "Karya.pdf", bytes: fixture("karya-contoh.pdf") });
    expect(pdf.teks).toBeNull();
    await expect(simpanBerkasKarya(nadia, { name: "x.exe", bytes: Buffer.from("MZ") })).rejects.toThrow(
      k.berkas.errors.jenis,
    );
    await expect(simpanBerkasKarya(nadia, { name: "x.txt", bytes: Buffer.alloc(0) })).rejects.toThrow(
      k.berkas.errors.kosong,
    );
    await expect(
      simpanBerkasKarya(nadia, { name: "x.txt", bytes: Buffer.alloc(6 * 1024 * 1024, 0x61) }),
    ).rejects.toThrow(/terlalu besar/);

    // Penulis dan pembaca rapor boleh mengunduh; petani lain tidak
    expect(await bacaBerkas(nadia, pdf.id)).toBeTruthy();
    expect(await bacaBerkas(await user("mentor-zahra"), pdf.id)).toBeTruthy();
    expect(await bacaBerkas(await user("pengampu"), pdf.id)).toBeTruthy();
    expect(await bacaBerkas(await user("rafi"), pdf.id)).toBeNull();
  });

  it("karya kelas lewat webhook menautkan berkas milik penulisnya saja", async () => {
    const nadia = await user("nadia");
    const rafi = await user("rafi");
    const milikNadia = await simpanBerkasKarya(nadia, { name: "n.pdf", bytes: fixture("karya-contoh.pdf") });
    const milikRafi = await simpanBerkasKarya(rafi, { name: "r.pdf", bytes: fixture("karya-contoh.pdf") });
    const kirim = async (id: string, fileId: string) => {
      const ev = khEventSchema.parse({
        id,
        occurredAt: new Date().toISOString(),
        thalibId: nadia.thalibId,
        classSlug: "indahkan-lukamu",
        type: "work.submitted",
        data: { workId: id, title: `Karya ${id}`, body: "Isi", ayatRef: "QS Al-Asr", bidang: "akhlak", fileId },
      });
      await processKhEvent(ev, ev);
      return (await db.select().from(s.works).where(eq(s.works.externalId, id)))[0]!;
    };
    expect((await kirim("w_berkas_1", milikNadia.id)).fileId).toBe(milikNadia.id);
    expect((await kirim("w_berkas_2", milikRafi.id)).fileId).toBeNull();
  });

  it("karya di luar kelas juga bisa membawa berkas", async () => {
    // Lahan Faiz penuh di seed; pakai Nadia yang pernah ikut kelas
    const nadia = await user("nadia");
    const f = await simpanBerkasKarya(nadia, { name: "m.txt", bytes: Buffer.from("Isi mandiri") });
    const { work } = await writeOutsideClass(nadia, {
      title: "Catatan mandiri",
      body: f.teks!,
      ayatRef: "QS Al-Insyirah: 5",
      bidang: "psikologi",
      methods: [],
      fileId: f.id,
    });
    expect(work.id).toBeTruthy();
    const [w] = await db.select().from(s.works).where(eq(s.works.id, work.id));
    expect(w!.fileId).toBe(f.id);
  });

  it("formulir karya terisi dari ide terakhir", async () => {
    const c = await kelas();
    const nadia = await user("nadia");
    const room = await loadKhClassroom((await getEnrollment(c.id, nadia.id))!);
    expect(room.ide).toMatchObject({ ayatRef: expect.any(String), bidang: expect.any(String) });
    expect(room.ide!.ayatRef.length).toBeGreaterThan(0);
  });

  it("Meja mentor: semua mentor kelas menjawab; petani bertanya hanya di fase menulis; pengampu membaca", async () => {
    const c = await kelas();
    const [nadia, zahra, pengampu, host] = await Promise.all(["nadia", "mentor-zahra", "pengampu", "host"].map(user));
    const meja = (await listChannels(nadia)).find((x) => x.kind === "meja")!;
    expect(meja).toBeTruthy();

    await setFase(c.id, "materi");
    let v = await listMessages(nadia, meja.id);
    expect(v.access).toMatchObject({ read: true, write: false });
    await expect(postMessage(nadia, meja.id, "Boleh tanya?")).rejects.toThrow();

    await setFase(c.id, "menulis");
    expect((await listMessages(nadia, meja.id)).access.write).toBe(true);
    const tanya = await postMessage(nadia, meja.id, "Mentor Zahra, judul saya terlalu panjang?");
    // Pertanyaan petani memanggil semua mentor kelas (bukan hanya mentor kelompoknya)
    const mentorIds = (await db.select({ id: s.groups.mentorId }).from(s.groups).where(eq(s.groups.classId, c.id))).map(
      (g) => g.id,
    );
    for (const id of mentorIds) {
      const n = await db
        .select()
        .from(s.notifications)
        .where(and(eq(s.notifications.userId, id), eq(s.notifications.url, `/chat?c=${meja.id}`)));
      expect(n.length).toBeGreaterThan(0);
    }
    // Mentor (bukan mentor kelompok Nadia pun) menjawab → Nadia diberi tahu
    const sebelum = (await db.select().from(s.notifications).where(eq(s.notifications.userId, nadia.id))).length;
    await postMessage(zahra, meja.id, "Cukup, coba dipadatkan jadi lima kata.", tanya.id);
    const sesudah = (await db.select().from(s.notifications).where(eq(s.notifications.userId, nadia.id))).length;
    expect(sesudah).toBe(sebelum + 1);

    v = await listMessages(pengampu, meja.id);
    expect(v.access).toMatchObject({ read: true, write: false });
    expect((await listMessages(host, meja.id)).access).toMatchObject({ write: true, moderate: true });
    await setFase(c.id, "kurasi");
  });

  it("kelas baru dari host mendapat forum dan Meja mentor sekali saja", async () => {
    const [baru] = await db
      .insert(s.classes)
      .values({ slug: "kelas-uji-kanal", title: "Kelas Uji Kanal", cycleNo: 9, status: "draf" })
      .returning();
    const a = await db.transaction((tx) => pastikanKanalKelas(tx, baru!.id));
    const b = await db.transaction((tx) => pastikanKanalKelas(tx, baru!.id));
    expect(b.forum.id).toBe(a.forum.id);
    expect(b.meja.id).toBe(a.meja.id);
    const semua = await db.select().from(s.channels).where(eq(s.channels.classId, baru!.id));
    expect(semua.map((x) => x.kind).sort()).toEqual(["forum", "meja"]);
  });
});
