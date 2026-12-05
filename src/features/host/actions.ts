"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { products } from "@/db/schema";
import { assertCapability } from "@/lib/auth/session";
import { dismissReport, deleteMessage } from "@/features/chat/service";

export type HostState = { ok?: string; error?: string } | null;

const optInt = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "").trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : NaN;
};
export async function updateProductAction(_p: HostState, fd: FormData): Promise<HostState> {
  await assertCapability("content.manage");
  const price = optInt(fd.get("price"));
  if (Number.isNaN(price)) return { error: "Harga tidak valid." };
  const status = z.enum(["draf", "preorder", "habis"]).parse(fd.get("status"));
  await db
    .update(products)
    .set({ name: String(fd.get("name")).trim(), price, status })
    .where(eq(products.id, String(fd.get("id"))));
  revalidatePath("/toko");
  return { ok: "ok" };
}

export async function moderateAction(fd: FormData) {
  const host = await assertCapability("forum.moderate");
  const reportId = String(fd.get("reportId"));
  if (fd.get("op") === "delete") await deleteMessage(host, String(fd.get("messageId")));
  else await dismissReport(reportId);
  revalidatePath("/host");
}
