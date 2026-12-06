"use server";

import { revalidatePath } from "next/cache";
import { assertCapability, assertUser } from "@/lib/auth/session";
import { k } from "@/content/kamus";
import {
  expandLand,
  GardenError,
  requestTaste,
  respondTaste,
  reviewWork,
  takeFromSharedQueue,
  hostAssignWork,
  setGardenPrivate,
  writeOutsideClass,
} from "./service";

export type GardenState = { ok?: string; error?: string; code?: string; workId?: string } | null;

/** Tulis karya di luar kelas → pohon baru (status menunggu). */
export async function writeWorkAction(_prev: GardenState, fd: FormData): Promise<GardenState> {
  const user = await assertUser();
  try {
    const { work } = await writeOutsideClass(user, {
      title: String(fd.get("title") ?? ""),
      body: String(fd.get("body") ?? ""),
      ayatRef: String(fd.get("ayatRef") ?? ""),
      bidang: String(fd.get("bidang") ?? ""),
      methods: fd.getAll("methods").map(String),
      fileId: String(fd.get("fileId") ?? "") || null,
    });
    revalidatePath("/kebun");
    return { ok: k.kebun.tulisBerhasil, workId: work.id };
  } catch (e) {
    if (e instanceof GardenError) return { error: e.message, code: e.code };
    throw e;
  }
}

export async function expandAction(): Promise<GardenState> {
  const user = await assertUser();
  try {
    const r = await expandLand(user);
    revalidatePath("/kebun");
    return { ok: r.grown ? k.kebun.diperluasTertanam(r.grown) : k.kebun.diperluas };
  } catch (e) {
    if (e instanceof GardenError) return { error: e.message, code: e.code };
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

/** Mentor menandai karya sudah diperiksa (kelas atau di luar kelas). */
export async function reviewWorkAction(_prev: GardenState, fd: FormData): Promise<GardenState> {
  const mentor = await assertCapability("dashboard.mentor");
  try {
    await reviewWork(mentor, String(fd.get("workId")));
    revalidatePath("/mentor");
    return { ok: "ok" };
  } catch (e) {
    if (e instanceof GardenError) return { error: e.message };
    throw e;
  }
}

export async function takeWorkAction(_prev: GardenState, fd: FormData): Promise<GardenState> {
  const mentor = await assertCapability("dashboard.mentor");
  try {
    await takeFromSharedQueue(mentor, String(fd.get("workId")));
    revalidatePath("/mentor");
    return { ok: "ok" };
  } catch (e) {
    if (e instanceof GardenError) return { error: e.message };
    throw e;
  }
}

/** Host memindahkan karya mandiri ke mentor tertentu atau ke antrean bersama. */
export async function assignWorkAction(_prev: GardenState, fd: FormData): Promise<GardenState> {
  const host = await assertCapability("dashboard.host");
  const to = String(fd.get("mentorId") ?? "");
  try {
    await hostAssignWork(host, String(fd.get("workId")), to === "bersama" || !to ? null : to);
    revalidatePath("/host");
    return { ok: k.host.karyaMandiri.dipindah };
  } catch (e) {
    if (e instanceof GardenError) return { error: e.message };
    throw e;
  }
}
