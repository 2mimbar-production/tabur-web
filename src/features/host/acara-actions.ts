"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { assertCapability } from "@/lib/auth/session";
import { dariInputWaktu } from "@/lib/format";
import { k } from "@/content/kamus";
import { AcaraError, simpanKelas, simpanSeminar } from "./acara";

export type AcaraState = { ok?: string; error?: string } | null;

const teks = (fd: FormData, key: string) => String(fd.get(key) ?? "");
const angka = (fd: FormData, key: string) => {
  const s = teks(fd, key).trim();
  return s ? Number(s) : null;
};
const json = (fd: FormData, key: string) => {
  try {
    return JSON.parse(teks(fd, key) || "[]") as unknown;
  } catch {
    return null;
  }
};
const idAtauNull = (fd: FormData, key: string) => teks(fd, key).trim() || null;

/** Buat (tanpa id) atau ubah seminar dari editor acara host. */
export async function simpanSeminarAction(_p: AcaraState, fd: FormData): Promise<AcaraState> {
  const host = await assertCapability("content.manage");
  const id = idAtauNull(fd, "id") ?? undefined;
  let hasil: { id: string; slug: string };
  try {
    hasil = await simpanSeminar(
      host,
      {
        title: teks(fd, "title"),
        theme: teks(fd, "theme"),
        description: teks(fd, "description"),
        speaker: teks(fd, "speaker"),
        venue: teks(fd, "venue"),
        startsAt: dariInputWaktu(fd.get("startsAt")),
        capacity: angka(fd, "capacity") ?? NaN,
        status: teks(fd, "status") as "draf",
        rundown: (json(fd, "rundown") ?? []) as { waktu: string; acara: string }[],
        imageId: idAtauNull(fd, "imageId"),
        classId: idAtauNull(fd, "classId"),
        ticketFields: json(fd, "ticketFields"),
      },
      id,
    );
  } catch (e) {
    if (e instanceof AcaraError) return { error: e.message };
    throw e;
  }
  revalidatePath("/", "layout");
  if (!id) redirect(`/host/acara/seminar/${hasil.id}?baru=1`);
  return { ok: k.host.acara.tersimpan };
}

/** Buat (tanpa id) atau ubah kelas dari editor acara host. */
export async function simpanKelasAction(_p: AcaraState, fd: FormData): Promise<AcaraState> {
  const host = await assertCapability("content.manage");
  const id = idAtauNull(fd, "id") ?? undefined;
  let hasil: { id: string; slug: string };
  try {
    hasil = await simpanKelas(
      host,
      {
        title: teks(fd, "title"),
        cycleNo: angka(fd, "cycleNo") ?? NaN,
        theme: teks(fd, "theme"),
        description: teks(fd, "description"),
        price: angka(fd, "price"),
        priceIsExample: fd.get("priceIsExample") === "on",
        status: teks(fd, "status") as "draf",
        startsAt: dariInputWaktu(fd.get("startsAt")),
        mentorCapacity: angka(fd, "mentorCapacity") ?? NaN,
        khCourseRef: teks(fd, "khCourseRef"),
        imageId: idAtauNull(fd, "imageId"),
      },
      id,
    );
  } catch (e) {
    if (e instanceof AcaraError) return { error: e.message };
    throw e;
  }
  revalidatePath("/", "layout");
  if (!id) redirect(`/host/acara/kelas/${hasil.id}?baru=1`);
  return { ok: k.host.acara.tersimpan };
}
