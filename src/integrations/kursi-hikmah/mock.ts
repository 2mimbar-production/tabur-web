import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { appSettings } from "@/db/schema";
import { env } from "@/lib/env";
import { postToSelf } from "@/lib/self-fetch";
import type { KhEvent, KursiHikmahClient } from "./types";
import { signKhBody } from "./signature";

export const KH_MOCK_FAIL_SETTING = "kh_mock_fail";

/**
 * Mock Kursi Hikmah. Bisa disetel gagal dari dashboard owner
 * (Pengaturan sistem) untuk mencoba antrean coba ulang & buka akses manual.
 */
export const kursiHikmahMock: KursiHikmahClient = {
  kind: "mock",
  async openEnrollment({ thalibId, classSlug, orderId }) {
    const [s] = await db.select().from(appSettings).where(eq(appSettings.key, KH_MOCK_FAIL_SETTING)).limit(1);
    if (s?.value === true) throw new Error("Kursi Hikmah (tiruan) sedang disetel gagal");
    return {
      khEnrollmentId: `kh_${classSlug}_${thalibId}_${orderId}`.slice(0, 120),
      classUrl: `/demo/kursi-hikmah/${classSlug}`,
    };
  },
};

/**
 * Tiruan ruang kelas mengirim kejadian ke webhook Tabur yang SAMA dengan
 * yang nanti dipakai Kursi Hikmah sungguhan (SPEC §5, §7.2).
 */
export async function sendMockKhEvent(event: Omit<KhEvent, "id" | "occurredAt"> & { id?: string }) {
  const full = {
    id: event.id ?? `evt_demo_${crypto.randomUUID()}`,
    occurredAt: new Date().toISOString(),
    ...event,
  };
  const body = JSON.stringify(full);
  return postToSelf("/api/integrations/kursi-hikmah/events", body, {
    "x-signature": signKhBody(body, env.khWebhookSecret),
  });
}
