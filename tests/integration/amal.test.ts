import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import * as s from "@/db/schema";
import { resetDemo } from "@/features/demo/seed";
import {
  AmalError,
  parseMilestones,
  percentOf,
  publicPrograms,
  recordTransaction,
  saveProgram,
  unmatchedTransactions,
  validateFundraiserUrl,
} from "@/features/amal/service";
import { buildProposedWebhook, type ProposedWebhook } from "@/integrations/tarahum/webhook";
import type { TarahumTransaction } from "@/integrations/tarahum";
import { env } from "@/lib/env";
import { POST } from "@/app/api/integrations/tarahum/transaksi/route";

const noDb = process.env.TABUR_NO_TEST_DB === "1";
const program = async (slug: string) =>
  (await db.select().from(s.amalPrograms).where(eq(s.amalPrograms.slug, slug)))[0]!;
const tx = (id: string, over: Partial<TarahumTransaction> = {}): TarahumTransaction => ({
  transactionId: id,
  fundraiserId: "FR-DEMO-ALFATIH",
  amount: 1_000_000,
  status: "berhasil",
  transactedAt: new Date().toISOString(),
  donor: null,
  ...over,
});

describe("fungsi murni Amal Club", () => {
  it("persentase satu desimal (dibulatkan ke bawah); boleh lewat 100 bila dana melampaui target", () => {
    expect(percentOf(50, 200)).toBe(25);
    expect(percentOf(1, 3)).toBe(33.3);
    expect(percentOf(500, 200)).toBe(250);
    expect(percentOf(0, 0)).toBe(0);
  });

  it("milestone: satu per baris 'Nama | angka', diurutkan, titik ribuan boleh", () => {
    expect(parseMilestones("Atap | 3.000.000\n\nFondasi | 1000000")).toEqual([
      { name: "Fondasi", target: 1_000_000 },
      { name: "Atap", target: 3_000_000 },
    ]);
    expect(() => parseMilestones("Fondasi tanpa angka")).toThrow(AmalError);
    expect(() => parseMilestones("Nol | 0")).toThrow(AmalError);
  });

  it("link fundraiser: wajib https, domain mengikuti daftar Tarahum, tiruan hanya di mode demo", () => {
    expect(validateFundraiserUrl("/demo/tarahum/FR-1")).toBe("/demo/tarahum/FR-1");
    expect(() => validateFundraiserUrl("http://contoh.test/fr")).toThrow(AmalError);
    expect(() => validateFundraiserUrl("javascript:alert(1)")).toThrow(AmalError);
    const mutable = env as { tarahumFundraiserHosts: string[] };
    const before = mutable.tarahumFundraiserHosts;
    mutable.tarahumFundraiserHosts = ["tarahum.contoh"];
    try {
      expect(validateFundraiserUrl("https://tarahum.contoh/fr/1")).toBe("https://tarahum.contoh/fr/1");
      expect(validateFundraiserUrl("https://www.tarahum.contoh/fr/1")).toBe("https://www.tarahum.contoh/fr/1");
      expect(() => validateFundraiserUrl("https://tarahum.contoh.jahat.test/fr")).toThrow(AmalError);
    } finally {
      mutable.tarahumFundraiserHosts = before;
    }
  });
});

describe.skipIf(noDb)("Amal Club dengan basis data (SPEC §7.4)", () => {
  beforeAll(async () => {
    await resetDemo(db as never);
  });

  it("seed: hanya program tampil/selesai yang publik; terkumpul = jumlah transaksi berhasil", async () => {
    const list = await publicPrograms();
    expect(list.map((p) => p.slug)).toEqual(["wakaf-asrama-putra", "wakaf-madrasah-al-fatih"]);
    const alfatih = list.find((p) => p.slug === "wakaf-madrasah-al-fatih")!;
    // 60 jt + 35 jt + 2,5 jt berhasil; 5 jt dikembalikan tidak dihitung.
    expect(alfatih.collected).toBe(97_500_000);
    expect(alfatih.donorCount).toBe(3);
    expect(alfatih.percent).toBeCloseTo(39, 0);
    expect(alfatih.milestones.map((m) => m.reached)).toEqual([true, false, false]);
    expect(alfatih.nextMilestone?.name).toBe("Beasiswa satu semester");
  });

  it("idempoten: transaksi yang sama dua kali hanya dihitung sekali", async () => {
    const before = (await program("wakaf-madrasah-al-fatih")).collected;
    const a = await recordTransaction(tx("TRX-UJI-1"));
    const b = await recordTransaction(tx("TRX-UJI-1"));
    expect(a.duplicate).toBe(false);
    expect(b.duplicate).toBe(true);
    expect((await program("wakaf-madrasah-al-fatih")).collected).toBe(before + 1_000_000);
    const rows = await db
      .select()
      .from(s.amalTransactions)
      .where(eq(s.amalTransactions.tarahumTransactionId, "TRX-UJI-1"));
    expect(rows).toHaveLength(1);
  });

  it("hanya transaksi berhasil yang menambah; menunggu → berhasil menambah; berhasil → dikembalikan mengurangi", async () => {
    const p0 = (await program("wakaf-madrasah-al-fatih")).collected;
    await recordTransaction(tx("TRX-UJI-2", { status: "menunggu", amount: 400_000 }));
    expect((await program("wakaf-madrasah-al-fatih")).collected).toBe(p0);
    await recordTransaction(tx("TRX-UJI-3", { status: "gagal", amount: 700_000 }));
    expect((await program("wakaf-madrasah-al-fatih")).collected).toBe(p0);

    await recordTransaction(tx("TRX-UJI-2", { status: "berhasil", amount: 400_000 }));
    expect((await program("wakaf-madrasah-al-fatih")).collected).toBe(p0 + 400_000);

    // Kiriman terlambat "menunggu" tidak menurunkan status.
    const late = await recordTransaction(tx("TRX-UJI-2", { status: "menunggu", amount: 400_000 }));
    expect(late.duplicate).toBe(true);

    await recordTransaction(tx("TRX-UJI-2", { status: "dikembalikan", amount: 400_000 }));
    expect((await program("wakaf-madrasah-al-fatih")).collected).toBe(p0);
  });

  it("data inti transaksi yang berubah ditolak 409", async () => {
    await recordTransaction(tx("TRX-UJI-4", { amount: 250_000 }));
    const e = await recordTransaction(tx("TRX-UJI-4", { amount: 9_250_000 })).catch((x) => x);
    expect(e).toBeInstanceOf(AmalError);
    expect((e as AmalError).status).toBe(409);
  });

  it("donatur yang mengizinkan ditautkan ke akun lewat ID Thalib", async () => {
    const [faiz] = await db.select().from(s.users).where(eq(s.users.username, "faiz"));
    await recordTransaction(tx("TRX-UJI-5", { donor: { name: faiz!.name, thalibId: faiz!.thalibId } }));
    const [row] = await db
      .select()
      .from(s.amalTransactions)
      .where(eq(s.amalTransactions.tarahumTransactionId, "TRX-UJI-5"));
    expect(row).toMatchObject({ userId: faiz!.id, donorName: faiz!.name });
  });

  it("fundraiser belum terdaftar: transaksi disimpan, lalu dihitung saat host mendaftarkan program", async () => {
    const r = await recordTransaction(tx("TRX-UJI-6", { fundraiserId: "FR-BARU", amount: 2_000_000 }));
    expect(r.programId).toBeNull();
    expect((await unmatchedTransactions()).find((u) => u.fundraiserId === "FR-BARU")?.total).toBe(2_000_000);

    const id = await saveProgram({
      title: "Wakaf Uji Baru",
      description: "",
      target: 10_000_000,
      fundraiserUrl: "/demo/tarahum/FR-BARU",
      tarahumFundraiserId: "FR-BARU",
      milestones: "Tahap 1 | 1.000.000\nTahap 2 | 5.000.000",
      status: "tampil",
      sortOrder: 9,
    });
    const [p] = await db.select().from(s.amalPrograms).where(eq(s.amalPrograms.id, id));
    expect(p).toMatchObject({ collected: 2_000_000, donorCount: 1, slug: "wakaf-uji-baru" });
    expect(await unmatchedTransactions()).toHaveLength(0);
  });

  it("host: fundraiser yang sama tidak boleh dipakai dua program; milestone tidak boleh melebihi target", async () => {
    const base = {
      title: "Program Ganda",
      description: "",
      target: 5_000_000,
      fundraiserUrl: "/demo/tarahum/FR-DEMO-ALFATIH",
      tarahumFundraiserId: "FR-DEMO-ALFATIH",
      milestones: "",
      status: "draf" as const,
      sortOrder: 0,
    };
    await expect(saveProgram(base)).rejects.toThrow(AmalError);
    await expect(
      saveProgram({ ...base, tarahumFundraiserId: "FR-LAIN", milestones: "Terlalu besar | 9.000.000" }),
    ).rejects.toThrow(AmalError);
    await expect(saveProgram({ ...base, tarahumFundraiserId: "FR-LAIN", target: 5 })).rejects.toThrow(AmalError);
  });

  describe("rute webhook", () => {
    const secret = env.tarahumWebhookSecret;
    const body = (id: string): ProposedWebhook => ({
      event_id: `evt_${id}`,
      transaction: {
        id,
        fundraiser_id: "FR-DEMO-ASRAMA",
        amount: 150_000,
        currency: "IDR",
        status: "success",
        occurred_at: new Date().toISOString(),
        donor: { consent: false, name: "Tidak boleh tersimpan" },
      },
    });
    const send = (raw: string, headers: Record<string, string>) =>
      POST(new Request("http://localhost/api/integrations/tarahum/transaksi", { method: "POST", body: raw, headers }));

    it("200 untuk webhook sah, idempoten, dan nama donatur tanpa izin tidak disimpan", async () => {
      const before = (await program("wakaf-asrama-putra")).collected;
      const w = buildProposedWebhook(body("TRX-RUTE-1"), secret);
      const r1 = await send(w.raw, w.headers);
      expect(r1.status).toBe(200);
      expect(await r1.json()).toMatchObject({ ok: true, duplicate: false, terdaftar: true });
      const r2 = await send(w.raw, w.headers);
      expect(await r2.json()).toMatchObject({ duplicate: true });
      expect((await program("wakaf-asrama-putra")).collected).toBe(before + 150_000);
      const [row] = await db
        .select()
        .from(s.amalTransactions)
        .where(eq(s.amalTransactions.tarahumTransactionId, "TRX-RUTE-1"));
      expect(row?.donorName).toBeNull();
    });

    it("401 untuk tanda tangan salah, 422 untuk isi tidak sesuai kontrak", async () => {
      const w = buildProposedWebhook(body("TRX-RUTE-2"), "rahasia-palsu");
      expect((await send(w.raw, w.headers)).status).toBe(401);
      const bad = buildProposedWebhook(
        { ...body("TRX-RUTE-3"), transaction: { ...body("x").transaction, amount: 0 } },
        secret,
      );
      expect((await send(bad.raw, bad.headers)).status).toBe(422);
      const rows = await db
        .select()
        .from(s.amalTransactions)
        .where(eq(s.amalTransactions.tarahumTransactionId, "TRX-RUTE-2"));
      expect(rows).toHaveLength(0);
    });
  });
});
