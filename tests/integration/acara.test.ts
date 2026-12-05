import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import * as s from "@/db/schema";
import { resetDemo } from "@/features/demo/seed";
import {
  AcaraError,
  ambilGambar,
  pesertaKelas,
  pesertaSeminar,
  simpanGambar,
  simpanKelas,
  simpanSeminar,
  validasiIsian,
} from "@/features/host/acara";
import { ISIAN_STANDAR } from "@/config/isian-tiket";
import { closeSeminar, registerTicket, seminarUtama } from "@/features/tiket/service";
import { startCheckout } from "@/features/kelas/service";
import { dariInputWaktu, keInputWaktu } from "@/lib/format";

const noDb = process.env.TABUR_NO_TEST_DB === "1";
const user = async (username: string) => (await db.select().from(s.users).where(eq(s.users.username, username)))[0]!;

const dasarSeminar = {
  title: "Seminar Uji",
  theme: "",
  description: "Satu.\n\nDua.",
  speaker: "Ustadz Budi Ashari",
  venue: "",
  startsAt: null,
  capacity: 100,
  status: "draf" as const,
  rundown: [
    { waktu: "08.00", acara: "Pembukaan" },
    { waktu: "", acara: "" },
  ],
  imageId: null,
  classId: null,
  ticketFields: ISIAN_STANDAR,
};

describe("isian tiket & waktu (tanpa basis data)", () => {
  it("validasi isian: kunci unik, minimal 2 pilihan, isian bebas harus salah satu pilihan", () => {
    expect(validasiIsian(ISIAN_STANDAR)).toHaveLength(ISIAN_STANDAR.length);
    expect(() => validasiIsian([...ISIAN_STANDAR, ISIAN_STANDAR[0]])).toThrow(AcaraError);
    expect(() => validasiIsian([{ key: "ukuran", label: "Ukuran", type: "radio", options: ["S"] }])).toThrow(
      /minimal 2/,
    );
    expect(() =>
      validasiIsian([{ key: "ukuran", label: "Ukuran", type: "radio", options: ["S", "M"], otherOption: "XL" }]),
    ).toThrow(/isian bebas/);
    expect(() => validasiIsian([{ key: "Ukuran Kaos", label: "Ukuran", type: "text" }])).toThrow(AcaraError);
    expect(() => validasiIsian("bukan daftar")).toThrow(AcaraError);
    // Pilihan dibuang untuk jenis tanpa pilihan; pilihan ganda dirapikan
    expect(
      validasiIsian([
        { key: "a", label: "A", type: "text", options: ["x", "y"] },
        { key: "b", label: "B", type: "multi", options: ["x", "x", "y"] },
      ]),
    ).toEqual([
      { key: "a", label: "A", type: "text" },
      { key: "b", label: "B", type: "multi", options: ["x", "y"] },
    ]);
  });

  it("input datetime-local dibaca sebagai WIB dan kembali sama", () => {
    const d = dariInputWaktu("2026-12-20T08:00")!;
    expect(d.toISOString()).toBe("2026-12-20T01:00:00.000Z");
    expect(keInputWaktu(d)).toBe("2026-12-20T08:00");
    expect(dariInputWaktu("")).toBeNull();
    expect(Number.isNaN(dariInputWaktu("besok")!.getTime())).toBe(true);
  });
});

describe.skipIf(noDb)("pengelola acara host (basis data uji)", () => {
  beforeAll(async () => {
    await resetDemo(db as never);
  });

  it("host membuat seminar: slug unik, susunan acara kosong dibuang, laman bisa diubah", async () => {
    const host = await user("host");
    const a = await simpanSeminar(host, dasarSeminar);
    const b = await simpanSeminar(host, dasarSeminar);
    expect(a.slug).toBe("seminar-uji");
    expect(b.slug).toBe("seminar-uji-2");
    const [row] = await db.select().from(s.seminars).where(eq(s.seminars.id, a.id));
    expect(row).toMatchObject({ status: "draf", speaker: "Ustadz Budi Ashari", theme: null, venue: null });
    expect(row!.rundown).toEqual([{ waktu: "08.00", acara: "Pembukaan" }]);

    await simpanSeminar(host, { ...dasarSeminar, title: "Seminar Uji Diubah", status: "buka" }, a.id);
    const [ubah] = await db.select().from(s.seminars).where(eq(s.seminars.id, a.id));
    expect(ubah).toMatchObject({ title: "Seminar Uji Diubah", slug: "seminar-uji", status: "buka" });

    await expect(simpanSeminar(host, { ...dasarSeminar, title: "x" })).rejects.toThrow(/Judul/);
    await expect(simpanSeminar(host, { ...dasarSeminar, capacity: 0 })).rejects.toThrow(/Kuota/);
  });

  it("seminar baru langsung bisa diambil tiketnya dengan isian yang diatur host", async () => {
    const host = await user("host");
    const maryam = await user("maryam");
    const { id, slug } = await simpanSeminar(host, {
      ...dasarSeminar,
      title: "Seminar Kaos",
      status: "buka",
      ticketFields: [{ key: "ukuran", label: "Ukuran kaos", type: "radio", options: ["S", "M", "L"], required: true }],
    });
    await expect(
      registerTicket({ user: maryam, seminarSlug: slug, answers: {}, agreeHangus: true, sedekah: null, utm: {} }),
    ).rejects.toThrow(/wajib/);
    const r = await registerTicket({
      user: maryam,
      seminarSlug: slug,
      answers: { ukuran: "M" },
      agreeHangus: true,
      sedekah: null,
      utm: {},
    });
    expect(r.kind).toBe("ticket");
    const rows = await pesertaSeminar(id, { q: "maryam" });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ name: "Maryam Baru", status: "aktif", undangan: false });
    expect(rows[0]!.answers).toEqual({ ukuran: "M" });
    expect(await pesertaSeminar(id, { status: "hadir" })).toHaveLength(0);

    // Kuota tidak boleh di bawah tiket yang sudah terbit
    await expect(simpanSeminar(host, { ...dasarSeminar, title: "Seminar Kaos", capacity: 0 }, id)).rejects.toThrow();
    // Seminar yang sudah ditutup tidak bisa dibuka lagi lewat form
    await closeSeminar(id);
    await simpanSeminar(host, { ...dasarSeminar, title: "Seminar Kaos", status: "buka" }, id);
    const [sem] = await db.select().from(s.seminars).where(eq(s.seminars.id, id));
    expect(sem!.status).toBe("selesai");
  });

  it("kelas: pendaftaran hanya dibuka bila harga diisi; checkout menolak harga kosong dan kelas tutup", async () => {
    const host = await user("host");
    const ahmad = await user("ahmad");
    const dasar = {
      title: "Kelas Siklus Dua",
      cycleNo: 2,
      theme: "",
      description: "",
      price: null,
      priceIsExample: false,
      status: "buka" as const,
      startsAt: null,
      mentorCapacity: 50,
      khCourseRef: "",
      imageId: null,
    };
    await expect(simpanKelas(host, dasar)).rejects.toThrow(/harga/i);
    await expect(simpanKelas(host, { ...dasar, price: 500 })).rejects.toThrow(/Harga/);
    const draf = await simpanKelas(host, { ...dasar, status: "draf" });
    expect(draf.slug).toBe("kelas-siklus-dua");
    await expect(
      startCheckout({ user: ahmad, slug: draf.slug, agreeNoRefund: true, agreeAnalitik: true, utm: {} }),
    ).rejects.toThrow();

    await simpanKelas(host, { ...dasar, price: 300_000, status: "berjalan" }, draf.id);
    await expect(
      startCheckout({ user: ahmad, slug: draf.slug, agreeNoRefund: true, agreeAnalitik: true, utm: {} }),
    ).rejects.toThrow(/tidak dibuka/);
    await simpanKelas(host, { ...dasar, price: 300_000 }, draf.id);
    const r = await startCheckout({ user: ahmad, slug: draf.slug, agreeNoRefund: true, agreeAnalitik: true, utm: {} });
    expect(r.redirectUrl).toContain("/demo/bayar/");
    expect(await pesertaKelas(draf.id)).toHaveLength(0); // belum bayar → belum peserta
  });

  it("Beranda menonjolkan seminar kelas aktif, lalu seminar yang dibuka", async () => {
    const [cls] = await db.select().from(s.classes).where(eq(s.classes.slug, "indahkan-lukamu"));
    expect((await seminarUtama(cls!.id))?.slug).toBe("indahkan-lukamu");
    const lain = await seminarUtama(null);
    expect(lain?.status).toBe("buka");
  });

  it("gambar: hanya JPG/PNG/WebP dan maks. 1,5 MB", async () => {
    const host = await user("host");
    await expect(simpanGambar(host, { type: "image/gif", size: 10, bytes: Buffer.from("x") })).rejects.toThrow(/JPG/);
    await expect(
      simpanGambar(host, { type: "image/webp", size: 2_000_000, bytes: Buffer.alloc(2_000_000) }),
    ).rejects.toThrow(/besar/);
    const id = await simpanGambar(host, { type: "image/webp", size: 4, bytes: Buffer.from([1, 2, 3, 4]) });
    const g = await ambilGambar(id);
    expect(g).toMatchObject({ mime: "image/webp", bytes: 4 });
    expect(await ambilGambar("bukan-uuid")).toBeNull();
  });
});
