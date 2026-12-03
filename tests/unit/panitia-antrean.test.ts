import { describe, expect, it } from "vitest";
import {
  canUndo,
  countLocal,
  merge,
  normalizeCode,
  resolveLocal,
  search,
  type RosterTicket,
} from "@/components/panitia/antrean";

const t = (code: string, name: string, status: RosterTicket["status"] = "aktif"): RosterTicket => ({
  id: code,
  code,
  name,
  status,
  checkedInAt: status === "hadir" ? new Date().toISOString() : null,
  checkedInById: status === "hadir" ? "host" : null,
  checkedInByName: status === "hadir" ? "Host" : null,
  undangan: false,
  kebutuhan: null,
});
const list = [t("TBR-A1", "Faiz"), t("TBR-B2", "Nadia", "hadir"), t("TBR-C3", "Rizki", "hangus")];
const me = { id: "p1", name: "Panitia" };

describe("laman panitia: daftar di HP (offline)", () => {
  it("hasil lokal hijau/kuning/merah", () => {
    const now = new Date();
    const a = resolveLocal(list, { code: "TBR-A1" }, me, now);
    expect(a.result).toBe("masuk");
    expect(a.list.find((x) => x.code === "TBR-A1")?.checkedInById).toBe("p1");
    expect(resolveLocal(a.list, { code: "TBR-A1" }, me, now).result).toBe("sudah");
    expect(resolveLocal(list, { code: "TBR-C3" }, me, now).result).toBe("hangus");
    expect(resolveLocal(list, { code: "TBR-ZZ" }, me, now).result).toBe("tidak_dikenal");
    expect(countLocal(a.list)).toEqual({ hadir: 2, total: 3 });
  });

  it("normalisasi kode QR, cari manual, gabung pembaruan", () => {
    expect(normalizeCode(" tbr-a1 ")).toBe("TBR-A1");
    expect(normalizeCode("https://tabur.id/tiket?kode=TBR-A1")).toBe("TBR-A1");
    expect(search(list, "n")).toEqual([]);
    expect(search(list, "nad").map((x) => x.code)).toEqual(["TBR-B2"]);
    expect(search(list, "c3").map((x) => x.name)).toEqual(["Rizki"]);
    const m = merge(list, [{ ...list[0]!, status: "hadir" }]);
    expect(m).toHaveLength(3);
    expect(m.find((x) => x.code === "TBR-A1")?.status).toBe("hadir");
  });

  it("tombol batal: panitia sendiri ≤ 5 menit, host selalu", () => {
    const mine = { ...list[0]!, status: "hadir" as const, checkedInById: "p1", checkedInAt: new Date().toISOString() };
    const now = new Date();
    expect(canUndo(mine, { id: "p1", isHost: false }, 5, now)).toBe(true);
    expect(canUndo(mine, { id: "p1", isHost: false }, 5, new Date(now.getTime() + 6 * 60_000))).toBe(false);
    expect(canUndo(mine, { id: "p2", isHost: false }, 5, now)).toBe(false);
    expect(canUndo(mine, { id: "h", isHost: true }, 5, now)).toBe(true);
    expect(canUndo(list[0]!, { id: "h", isHost: true }, 5, now)).toBe(false);
  });
});
