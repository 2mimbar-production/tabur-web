import "server-only";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { amalSnapshots, donations, type User } from "@/db/schema";
import { tarahum, type Campaign } from "@/integrations/tarahum";
import { payments } from "@/integrations/payments";
import { env } from "@/lib/env";
import { orderId as makeOrderId } from "@/lib/format";
import { k } from "@/content/kamus";

const MAX_AGE_MS = 60 * 60 * 1000;

/** Ambil progres kampanye dari Tarahum dan simpan snapshot (cron tiap jam). */
export async function refreshCampaign(): Promise<Campaign> {
  const data = await tarahum.getCampaign(env.tarahumCampaignId);
  await db.insert(amalSnapshots).values({ campaignId: env.tarahumCampaignId, data });
  return data;
}

export async function getCampaign(): Promise<{ data: Campaign; fetchedAt: Date }> {
  const [snap] = await db
    .select()
    .from(amalSnapshots)
    .where(eq(amalSnapshots.campaignId, env.tarahumCampaignId))
    .orderBy(desc(amalSnapshots.fetchedAt))
    .limit(1);
  // Mock: selalu segar supaya sedekah/wakaf demo langsung terlihat.
  if (!snap || tarahum.kind === "mock" || Date.now() - snap.fetchedAt.getTime() > MAX_AGE_MS) {
    try {
      const data = await refreshCampaign();
      return { data, fetchedAt: new Date() };
    } catch (e) {
      if (snap) return { data: snap.data, fetchedAt: snap.fetchedAt };
      throw e;
    }
  }
  return { data: snap.data, fetchedAt: snap.fetchedAt };
}

export async function startWakaf(user: User, amount: number) {
  const n = Math.round(amount);
  if (!Number.isFinite(n) || n < 10_000 || n > 100_000_000) throw new Error(k.amal.errors.nominal);
  const oid = makeOrderId("WKF");
  await db.insert(donations).values({
    userId: user.id,
    kind: "wakaf",
    amount: n,
    akadText: k.amal.akad,
    orderId: oid,
  });
  const t = await payments.tarahum.createTransaction({
    orderId: oid,
    amount: n,
    customer: { firstName: user.name, email: user.email, phone: user.phone ?? undefined },
    items: [{ id: "wakaf-al-fatih", name: k.amal.itemName, price: n, quantity: 1 }],
  });
  return t.redirectUrl;
}
