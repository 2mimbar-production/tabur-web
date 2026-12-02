"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { assertCapability, assertUser } from "@/lib/auth/session";
import { getUtm } from "@/lib/utm-server";
import { track } from "@/lib/analytics";
import { db } from "@/db";
import { tickets } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { checkIn, closeSeminar, registerTicket, TicketError } from "./service";
import { k } from "@/content/kamus";

export type ActionState = { error?: string; ok?: string } | null;

export async function registerTicketAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await assertUser();
  const raw = Object.fromEntries(fd.entries());
  const sedekahRaw = String(fd.get("sedekah") ?? "");
  const sedekah = sedekahRaw === "custom" ? Number(fd.get("sedekahCustom")) : Number(sedekahRaw);
  let target: string;
  try {
    const r = await registerTicket({
      user,
      seminarSlug: String(fd.get("slug")),
      answers: raw,
      agreeHangus: fd.get("agreeHangus") === "on",
      sedekah: Number.isFinite(sedekah) && sedekah > 0 ? sedekah : null,
      utm: await getUtm(),
    });
    target = r.kind === "ticket" ? `/tiket/${r.ticketId}?baru=1` : r.redirectUrl;
  } catch (e) {
    if (e instanceof TicketError) return { error: e.message };
    throw e;
  }
  redirect(target);
}

export async function checkInAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const host = await assertCapability("seminar.checkin");
  try {
    const t = await checkIn(String(fd.get("code") ?? ""), host.id);
    revalidatePath("/host");
    const { users } = await import("@/db/schema");
    const [u] = await db.select({ name: users.name }).from(users).where(eq(users.id, t.userId));
    return { ok: k.host.checkin.berhasil(u?.name ?? "") };
  } catch (e) {
    if (e instanceof TicketError) return { error: e.message };
    throw e;
  }
}

export async function closeSeminarAction(fd: FormData) {
  await assertCapability("seminar.checkin");
  const n = await closeSeminar(String(fd.get("seminarId")));
  revalidatePath("/host");
  redirect(`/host?tab=checkin&info=${encodeURIComponent(k.host.checkin.ditutup(n))}`);
}

/** Survei kepuasan seminar 1–5 (KPI kepuasan 4/5). Hanya pemegang tiket yang hadir. */
export async function surveyAction(fd: FormData) {
  const user = await assertUser();
  const ticketId = String(fd.get("ticketId"));
  const skor = Math.round(Number(fd.get("skor")));
  if (!(skor >= 1 && skor <= 5)) return;
  const [t] = await db
    .select()
    .from(tickets)
    .where(and(eq(tickets.id, ticketId), eq(tickets.userId, user.id)))
    .limit(1);
  if (!t || t.status !== "hadir") return;
  await track("survey.submitted", { seminarId: t.seminarId, skor }, user.id);
  redirect(`/tiket/${ticketId}?survei=1`);
}
