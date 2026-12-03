"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { classes, products, seminars } from "@/db/schema";
import { assertCapability } from "@/lib/auth/session";
import { dismissReport, deleteMessage } from "@/features/chat/service";

export type HostState = { ok?: string; error?: string } | null;

const optInt = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "").trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : NaN;
};
const optDate = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "").trim();
  return s ? new Date(s) : null;
};

const fieldSchema = z.array(
  z.object({
    key: z.string().regex(/^[a-z_]+$/),
    label: z.string().min(1),
    type: z.enum(["text", "textarea", "select", "radio", "multi", "checkbox"]),
    options: z.array(z.string()).optional(),
    required: z.boolean().optional(),
    otherOption: z.string().optional(),
    hint: z.string().optional(),
  }),
);

export async function updateSeminarAction(_p: HostState, fd: FormData): Promise<HostState> {
  await assertCapability("content.manage");
  let ticketFields;
  try {
    ticketFields = fieldSchema.parse(JSON.parse(String(fd.get("ticketFields") ?? "[]")));
  } catch {
    return { error: "Isian khusus tiket (JSON) tidak valid." };
  }
  const capacity = optInt(fd.get("capacity"));
  if (capacity === null || Number.isNaN(capacity)) return { error: "Kuota tidak valid." };
  const status = z.enum(["draf", "buka", "tutup", "selesai"]).parse(fd.get("status"));
  await db
    .update(seminars)
    .set({
      title: String(fd.get("title")).trim(),
      venue: String(fd.get("venue") ?? "").trim() || null,
      startsAt: optDate(fd.get("startsAt")),
      capacity,
      status,
      ticketFields,
    })
    .where(eq(seminars.id, String(fd.get("id"))));
  revalidatePath("/", "layout");
  return { ok: "ok" };
}

export async function updateClassAction(_p: HostState, fd: FormData): Promise<HostState> {
  await assertCapability("content.manage");
  const price = optInt(fd.get("price"));
  if (Number.isNaN(price)) return { error: "Harga tidak valid." };
  const status = z.enum(["draf", "buka", "berjalan", "selesai"]).parse(fd.get("status"));
  await db
    .update(classes)
    .set({
      title: String(fd.get("title")).trim(),
      price,
      priceIsExample: fd.get("priceIsExample") === "on",
      status,
      startsAt: optDate(fd.get("startsAt")),
    })
    .where(eq(classes.id, String(fd.get("id"))));
  revalidatePath("/", "layout");
  return { ok: "ok" };
}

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
