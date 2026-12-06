"use server";

import { revalidatePath } from "next/cache";
import { assertUser } from "@/lib/auth/session";
import { k } from "@/content/kamus";
import {
  PertanyaanError,
  aturRuang,
  ikutBertanya,
  kirimPertanyaan,
  tarikPertanyaan,
  ubahStatusPertanyaan,
} from "./pertanyaan-live";

export type PlState = { ok?: string; error?: string } | null;

const s = (fd: FormData, key: string) => String(fd.get(key) ?? "");

async function jalankan(fd: FormData, fn: () => Promise<unknown>, ok = "ok"): Promise<PlState> {
  try {
    await fn();
    const slug = s(fd, "slug");
    if (slug) revalidatePath(`/kelas/${slug}/pertanyaan`);
    revalidatePath("/host/kelas/[id]", "page");
    return { ok };
  } catch (e) {
    if (e instanceof PertanyaanError) return { error: e.message };
    throw e;
  }
}

export async function kirimPertanyaanAction(_p: PlState, fd: FormData) {
  const user = await assertUser();
  return jalankan(fd, () => kirimPertanyaan(user, s(fd, "classId"), s(fd, "body")), k.pertanyaanLive.terkirim);
}

export async function ikutBertanyaAction(_p: PlState, fd: FormData) {
  const user = await assertUser();
  return jalankan(fd, () => ikutBertanya(user, s(fd, "questionId"), s(fd, "ikut") === "1"));
}

export async function tarikPertanyaanAction(_p: PlState, fd: FormData) {
  const user = await assertUser();
  return jalankan(fd, () => tarikPertanyaan(user, s(fd, "questionId")));
}

export async function statusPertanyaanAction(_p: PlState, fd: FormData) {
  const user = await assertUser();
  const status = s(fd, "status");
  if (status !== "aktif" && status !== "dibahas" && status !== "disembunyikan") return { error: k.app.gagal };
  return jalankan(fd, () => ubahStatusPertanyaan(user, s(fd, "questionId"), status));
}

export async function aturRuangAction(_p: PlState, fd: FormData) {
  const user = await assertUser();
  return jalankan(fd, () => aturRuang(user, s(fd, "classId"), s(fd, "tutup") === "1"));
}
