import { describe, expect, it } from "vitest";
import { validateAnswers } from "@/features/tiket/service";
import { TICKET_FIELDS } from "@/features/demo/seed";
import { toCsv } from "@/features/owner/ekspor";

describe("isian tiket 3 Desember (SPEC §6.1 butir 2)", () => {
  it("sumber & pernah kajian wajib; isian lain opsional", () => {
    expect(() => validateAnswers(TICKET_FIELDS, { pernah_kajian: "Belum" })).toThrow(/wajib/);
    expect(() => validateAnswers(TICKET_FIELDS, { sumber: "Instagram" })).toThrow(/wajib/);
    expect(validateAnswers(TICKET_FIELDS, { sumber: "YouTube", pernah_kajian: "Rutin" })).toEqual({
      sumber: "YouTube",
      pernah_kajian: "Rutin",
    });
  });

  it("pilihan tidak dikenal ditolak", () => {
    expect(() => validateAnswers(TICKET_FIELDS, { sumber: "TikTok", pernah_kajian: "Belum" })).toThrow();
    expect(() => validateAnswers(TICKET_FIELDS, { sumber: "Teman", pernah_kajian: "Sering" })).toThrow();
  });

  it("'Lainnya' membawa isian bebas; kebutuhan khusus boleh lebih dari satu", () => {
    const a = validateAnswers(TICKET_FIELDS, {
      sumber: "Lainnya",
      sumber_lainnya: "Radio dakwah",
      pernah_kajian: "Kadang",
      pertanyaan: "Bagaimana memulai tadabbur?",
      kebutuhan_khusus: "Kursi roda|Lainnya",
      kebutuhan_khusus_lainnya: "Dekat pintu",
    });
    expect(a).toMatchObject({
      sumber: "Lainnya",
      sumber_lainnya: "Radio dakwah",
      kebutuhan_khusus: "Kursi roda, Lainnya",
      kebutuhan_khusus_lainnya: "Dekat pintu",
      pertanyaan: "Bagaimana memulai tadabbur?",
    });
    // isian bebas diabaikan bila "Lainnya" tidak dipilih
    expect(
      validateAnswers(TICKET_FIELDS, { sumber: "Teman", sumber_lainnya: "x", pernah_kajian: "Belum" }),
    ).not.toHaveProperty("sumber_lainnya");
  });

  it("tidak ada isian persetujuan dokumentasi", () => {
    expect(TICKET_FIELDS.map((f) => f.key)).toEqual([
      "sumber",
      "pernah_kajian",
      "pekerjaan",
      "pertanyaan",
      "kebutuhan_khusus",
    ]);
  });
});

describe("CSV ekspor", () => {
  it("meloloskan koma/kutip/baris baru, BOM untuk Excel, cegah injeksi rumus", () => {
    const csv = toCsv(
      ["A", "B"],
      [
        { A: 'x, "y"', B: "=SUM(1)" },
        { A: "baris\nbaru", B: 3 },
      ],
    );
    expect(csv.startsWith("﻿")).toBe(true);
    expect(csv).toContain('"x, ""y"""');
    expect(csv).toContain("'=SUM(1)");
    expect(csv).toContain('"baris\nbaru"');
  });
});
