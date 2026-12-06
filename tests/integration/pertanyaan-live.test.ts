import { beforeAll, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import * as s from "@/db/schema";
import { resetDemo } from "@/features/demo/seed";
import { k } from "@/content/kamus";
import { MAKS_PERTANYAAN_LIVE_PER_PESERTA } from "@/config/fase";
import { getClassBySlug } from "@/features/kelas/service";
import {
  aturRuang,
  ikutBertanya,
  kirimPertanyaan,
  ruangPertanyaan,
  tarikPertanyaan,
  ubahStatusPertanyaan,
} from "@/features/kelas/pertanyaan-live";

const noDb = process.env.TABUR_NO_TEST_DB === "1";
const user = async (username: string) => (await db.select().from(s.users).where(eq(s.users.username, username)))[0]!;
const kelas = async () => (await getClassBySlug("indahkan-lukamu"))!;
const e = k.pertanyaanLive.errors;

describe.skipIf(noDb)("ruang Pertanyaan Live (keputusan #109)", () => {
  beforeAll(async () => {
    await resetDemo(db as never);
  });

  it("seed: ruang sudah ditutup; peserta melihat yang dibahas, urut dari +1 terbanyak", async () => {
    const c = await kelas();
    expect(c.liveQuestionsClosedAt).not.toBeNull();
    const r = await ruangPertanyaan(await user("nadia"), c.id);
    expect(r.buka).toBe(false);
    expect(r.bolehBertanya).toBe(false);
    expect(r.dibahas.length).toBe(3);
    expect(r.dibahas.map((q) => q.suara)).toEqual([...r.dibahas.map((q) => q.suara)].sort((a, b) => b - a));
    await expect(kirimPertanyaan(await user("nadia"), c.id, "Tanya")).rejects.toThrow(e.tutup);
  });

  it("hanya peserta terbuka, mentor kelas, pengampu, dan host yang bisa masuk", async () => {
    const c = await kelas();
    await expect(ruangPertanyaan(await user("ahmad"), c.id)).rejects.toThrow(e.tidakBoleh); // belum membeli kelas
    expect((await ruangPertanyaan(await user("mentor-hasan"), c.id)).peran).toBe("mentor");
    expect((await ruangPertanyaan(await user("pengampu"), c.id)).peran).toBe("pengampu");
    expect((await ruangPertanyaan(await user("host"), c.id)).peran).toBe("staf");
  });

  it("Fase Sesi live: bertanya, +1, kuota, tarik, tutup saat live, tandai dibahas + notifikasi", async () => {
    const c = await kelas();
    await db.update(s.classes).set({ phase: "live", liveQuestionsClosedAt: null }).where(eq(s.classes.id, c.id));
    const [nadia, rafi, hasan, host, pengampu] = await Promise.all(
      ["nadia", "rafi", "mentor-hasan", "host", "pengampu"].map(user),
    );

    // Mentor tidak bertanya; ruang tidak menerima isi kosong
    await expect(kirimPertanyaan(hasan, c.id, "Tanya")).rejects.toThrow(e.tidakBoleh);
    await expect(kirimPertanyaan(nadia, c.id, "   ")).rejects.toThrow(e.kosong);

    const q = await kirimPertanyaan(nadia, c.id, "Bagaimana memilih ayat benih?");
    await expect(ikutBertanya(nadia, q.id, true)).rejects.toThrow(e.milikSendiri);
    await ikutBertanya(rafi, q.id, true);
    await ikutBertanya(rafi, q.id, true); // idempoten
    let r = await ruangPertanyaan(rafi, c.id);
    expect(r.aktif.find((x) => x.id === q.id)).toMatchObject({ suara: 1, ikut: true });
    expect(r.aktif[0]!.suara).toBeGreaterThanOrEqual(r.aktif.at(-1)!.suara);
    await ikutBertanya(rafi, q.id, false);
    r = await ruangPertanyaan(rafi, c.id);
    expect(r.aktif.find((x) => x.id === q.id)!.suara).toBe(0);
    await ikutBertanya(rafi, q.id, true);

    // Kuota per peserta
    const lain: string[] = [];
    for (let i = 1; i < MAKS_PERTANYAAN_LIVE_PER_PESERTA; i++)
      lain.push((await kirimPertanyaan(nadia, c.id, `Pertanyaan ke-${i + 1}`)).id);
    await expect(kirimPertanyaan(nadia, c.id, "Satu lagi")).rejects.toThrow(e.kuota(MAKS_PERTANYAAN_LIVE_PER_PESERTA));
    // Menarik pertanyaan sendiri membebaskan kuota; orang lain tidak bisa menariknya
    await expect(tarikPertanyaan(rafi, lain[0]!)).rejects.toThrow(e.tidakBoleh);
    await tarikPertanyaan(nadia, lain[0]!);
    expect((await ruangPertanyaan(nadia, c.id)).bolehBertanya).toBe(true);

    // Mentor menyembunyikan pertanyaan; peserta tidak melihatnya, moderator melihat
    await expect(ubahStatusPertanyaan(rafi, lain[1]!, "disembunyikan")).rejects.toThrow(e.tidakBoleh);
    await ubahStatusPertanyaan(hasan, lain[1]!, "disembunyikan");
    expect((await ruangPertanyaan(nadia, c.id)).aktif.map((x) => x.id)).not.toContain(lain[1]);
    expect((await ruangPertanyaan(host, c.id)).disembunyikan.map((x) => x.id)).toContain(lain[1]);

    // Live dimulai: mentor menutup ruang → tidak bisa bertanya atau +1
    await expect(aturRuang(rafi, c.id, true)).rejects.toThrow(e.tidakBoleh);
    await aturRuang(hasan, c.id, true);
    await expect(kirimPertanyaan(rafi, c.id, "Telat")).rejects.toThrow(e.tutup);
    await expect(ikutBertanya(rafi, q.id, false)).rejects.toThrow(e.tutup);

    // Pengampu menandai dibahas → penanya diberi tahu; mentor tidak bisa menandai
    await expect(ubahStatusPertanyaan(hasan, q.id, "dibahas")).rejects.toThrow(e.tidakBoleh);
    await ubahStatusPertanyaan(pengampu, q.id, "dibahas");
    const notif = await db
      .select()
      .from(s.notifications)
      .where(and(eq(s.notifications.userId, nadia.id), eq(s.notifications.title, "Pertanyaanmu dibahas")));
    expect(notif).toHaveLength(1);
    expect(notif[0]!.url).toBe(`/kelas/${c.slug}/pertanyaan`);
    expect((await ruangPertanyaan(nadia, c.id)).dibahas.map((x) => x.id)).toContain(q.id);

    // Host membuka lagi ruang
    await aturRuang(host, c.id, false);
    expect((await ruangPertanyaan(rafi, c.id)).buka).toBe(true);

    // Di luar Fase Sesi live ruang hanya bisa dibaca dan tidak bisa dibuka/ditutup
    await db.update(s.classes).set({ phase: "ide" }).where(eq(s.classes.id, c.id));
    expect((await ruangPertanyaan(rafi, c.id)).buka).toBe(false);
    await expect(aturRuang(host, c.id, true)).rejects.toThrow(e.tutup);

    // Sebelum Fase Sesi live peserta belum melihat ruangnya
    await db.update(s.classes).set({ phase: "materi" }).where(eq(s.classes.id, c.id));
    const awal = await ruangPertanyaan(rafi, c.id);
    expect(awal.terlihat).toBe(false);
    expect(awal.aktif).toHaveLength(0);
    await db.update(s.classes).set({ phase: "kurasi" }).where(eq(s.classes.id, c.id));
  });
});
