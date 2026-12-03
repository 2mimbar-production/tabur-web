"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { assertCapability } from "@/lib/auth/session";
import { k } from "@/content/kamus";
import { addStaff, removeStaff } from "./service";

/** Host/owner menugaskan akun sebagai panitia seminar (SPEC §6.1a). */
export async function addStaffAction(fd: FormData) {
  const host = await assertCapability("seminar.checkin");
  const seminarId = String(fd.get("seminarId") ?? "");
  const userId = String(fd.get("userId") ?? "");
  const slug = String(fd.get("slug") ?? "");
  if (!seminarId || !userId) return;
  await addStaff(seminarId, userId, host.id);
  revalidatePath("/host");
  redirect(`/host?tab=panitia&seminar=${encodeURIComponent(slug)}&info=${encodeURIComponent(k.host.panitia.ditambah)}`);
}

export async function removeStaffAction(fd: FormData) {
  await assertCapability("seminar.checkin");
  const seminarId = String(fd.get("seminarId") ?? "");
  const userId = String(fd.get("userId") ?? "");
  const slug = String(fd.get("slug") ?? "");
  if (!seminarId || !userId) return;
  await removeStaff(seminarId, userId);
  revalidatePath("/host");
  redirect(`/host?tab=panitia&seminar=${encodeURIComponent(slug)}&info=${encodeURIComponent(k.host.panitia.dicabut)}`);
}
