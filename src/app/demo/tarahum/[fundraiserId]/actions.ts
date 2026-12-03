"use server";

import { redirect } from "next/navigation";
import { env } from "@/lib/env";
import { getCurrentUser } from "@/lib/auth/session";
import { sendMockTarahumTransaction } from "@/integrations/tarahum/mock-sender";

/** Bayar tiruan di fundraiser Tarahum → webhook ke Tabur. Hanya mode demo. */
export async function mockDonateAction(fd: FormData) {
  if (!env.demoMode) throw new Error("Hanya mode demo");
  const fundraiserId = String(fd.get("fundraiserId") ?? "");
  const choice = String(fd.get("amount") ?? "");
  const amount = Math.round(choice === "custom" ? Number(fd.get("custom")) : Number(choice));
  const status = fd.get("hasil") === "gagal" ? "failed" : "success";
  const back = `/demo/tarahum/${encodeURIComponent(fundraiserId)}`;
  if (!Number.isFinite(amount) || amount < 10_000 || amount > 1_000_000_000) redirect(`${back}?hasil=nominal`);
  const user = await getCurrentUser();
  const consent = fd.get("consent") === "on";
  await sendMockTarahumTransaction({
    fundraiserId,
    amount,
    status,
    donor: { consent, name: String(fd.get("name") ?? "").trim() || null, thalibId: consent ? user?.thalibId : null },
  });
  redirect(`${back}?hasil=${status === "success" ? "berhasil" : "gagal"}`);
}
