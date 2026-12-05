"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertCapability } from "@/lib/auth/session";
import { k } from "@/content/kamus";
import { FaseError, lanjutFase, mundurFase, namaFase } from "./fase";

async function jalankan(fd: FormData, fn: (classId: string) => Promise<string>) {
  const classId = String(fd.get("classId") ?? "");
  let info: string;
  let error = false;
  try {
    info = await fn(classId);
  } catch (e) {
    if (!(e instanceof FaseError)) throw e;
    info = e.message;
    error = true;
  }
  revalidatePath("/", "layout");
  redirect(`/host/kelas/${classId}?${error ? "galat" : "info"}=${encodeURIComponent(info)}`);
}

export async function lanjutFaseAction(fd: FormData) {
  const host = await assertCapability("group.manage");
  await jalankan(fd, async (id) => k.fase.host.dilanjutkan(namaFase(await lanjutFase(host, id))));
}

export async function mundurFaseAction(fd: FormData) {
  const host = await assertCapability("group.manage");
  await jalankan(fd, async (id) => k.fase.host.dimundurkan(namaFase(await mundurFase(host, id))));
}
