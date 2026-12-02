"use server";

import { revalidatePath } from "next/cache";
import { assertUser } from "@/lib/auth/session";
import { GardenError, plantSeed, requestTaste, respondTaste, setGardenPrivate } from "./service";
import { k } from "@/content/kamus";

export type GardenState = { ok?: string; error?: string } | null;

export async function plantAction(_prev: GardenState, fd: FormData): Promise<GardenState> {
  const user = await assertUser();
  try {
    await plantSeed(user, String(fd.get("seedId")), Number(fd.get("plotIndex")));
    revalidatePath("/kebun");
    return { ok: k.kebun.ditanam };
  } catch (e) {
    if (e instanceof GardenError) return { error: e.message };
    throw e;
  }
}

export async function requestTasteAction(fd: FormData) {
  const user = await assertUser();
  try {
    await requestTaste(user, String(fd.get("workId")));
  } catch (e) {
    if (!(e instanceof GardenError)) throw e;
  }
  revalidatePath(`/kebun/${String(fd.get("username"))}`);
}

export async function respondTasteAction(fd: FormData) {
  const user = await assertUser();
  await respondTaste(user, String(fd.get("requestId")), fd.get("approve") === "1");
  revalidatePath("/kebun");
}

export async function setPrivateAction(fd: FormData) {
  const user = await assertUser();
  await setGardenPrivate(user, fd.get("private") === "1");
  revalidatePath("/kebun");
}
