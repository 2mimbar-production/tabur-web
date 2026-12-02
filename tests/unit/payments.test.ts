import { describe, expect, it } from "vitest";
import { mapMidtransStatus, midtransSignature, verifyMidtransSignature } from "@/integrations/payments/signature";
import { buildMockNotification, createMockGateway } from "@/integrations/payments/mock";

describe("tanda tangan Midtrans", () => {
  it("SHA-512 dari order_id + status_code + gross_amount + server_key", () => {
    // Contoh dari dokumentasi Midtrans
    const sig = midtransSignature("Postman-1578568851", "200", "10000.00", "VT-server-HJMpl9HLr_ntOKt5mRONdmKj");
    expect(sig).toMatch(/^[0-9a-f]{128}$/);
    expect(sig).toBe(midtransSignature("Postman-1578568851", "200", "10000.00", "VT-server-HJMpl9HLr_ntOKt5mRONdmKj"));
  });

  it("menolak tanda tangan yang salah atau kunci berbeda", () => {
    const n = buildMockNotification("KLS-1", 150000, "paid", "kunci-a");
    expect(verifyMidtransSignature(n, "kunci-a")).toBe(true);
    expect(verifyMidtransSignature(n, "kunci-b")).toBe(false);
    expect(verifyMidtransSignature({ ...n, gross_amount: "1.00" }, "kunci-a")).toBe(false);
    expect(verifyMidtransSignature({ ...n, signature_key: "abc" }, "kunci-a")).toBe(false);
  });

  it("memetakan status transaksi", () => {
    expect(mapMidtransStatus("settlement")).toBe("paid");
    expect(mapMidtransStatus("capture", "accept")).toBe("paid");
    expect(mapMidtransStatus("capture", "challenge")).toBe("pending");
    expect(mapMidtransStatus("pending")).toBe("pending");
    expect(mapMidtransStatus("expire")).toBe("expired");
    expect(mapMidtransStatus("deny")).toBe("failed");
    expect(mapMidtransStatus("cancel")).toBe("failed");
  });

  it("gateway mock memverifikasi notifikasinya sendiri", async () => {
    const gw = createMockGateway("tarahum", "kunci-t");
    const ok = await gw.verifyNotification(buildMockNotification("SDK-1", 50000, "paid", "kunci-t"));
    expect(ok).toEqual({ orderId: "SDK-1", status: "paid", grossAmount: 50000 });
    await expect(gw.verifyNotification(buildMockNotification("SDK-1", 50000, "paid", "kunci-lain"))).rejects.toThrow();
    const t = await gw.createTransaction({
      orderId: "SDK-1",
      amount: 1,
      customer: { firstName: "a", email: "a@b.test" },
      items: [],
    });
    expect(t.redirectUrl).toBe("/demo/bayar/SDK-1");
  });
});
