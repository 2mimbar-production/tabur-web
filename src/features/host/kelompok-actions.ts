"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertCapability } from "@/lib/auth/session";
import { k } from "@/content/kamus";
import { KelompokError, buatKelompok, hapusKelompok, terapkanPembagian, ubahKelompok } from "./kelompok";

type State = { ok?: string; error?: string } | null;
const teks = (fd: FormData, key: string) => String(fd.get(key) ?? "");

async function jalankan(fn: () => Promise<string>): Promise<State> {
  try {
    const ok = await fn();
    revalidatePath("/", "layout");
    return { ok };
  } catch (e) {
    if (e instanceof KelompokError) return { error: e.message };
    throw e;
  }
}

export async function buatKelompokAction(_p: State, fd: FormData): Promise<State> {
  const host = await assertCapability("group.manage");
  return jalankan(async () => {
    await buatKelompok(host, teks(fd, "classId"), {
      name: teks(fd, "name"),
      mentorId: teks(fd, "mentorId"),
      focus: teks(fd, "focus"),
    });
    return k.host.kelompok.dibuat;
  });
}

export async function ubahKelompokAction(_p: State, fd: FormData): Promise<State> {
  const host = await assertCapability("group.manage");
  return jalankan(async () => {
    await ubahKelompok(host, teks(fd, "groupId"), {
      name: teks(fd, "name"),
      mentorId: teks(fd, "mentorId"),
      focus: teks(fd, "focus"),
    });
    return k.host.kelompok.tersimpan;
  });
}

export async function hapusKelompokAction(fd: FormData) {
  const host = await assertCapability("group.manage");
  const classId = teks(fd, "classId");
  let info: string = k.host.kelompok.dihapus;
  try {
    await hapusKelompok(host, teks(fd, "groupId"));
  } catch (e) {
    if (!(e instanceof KelompokError)) throw e;
    info = e.message;
  }
  revalidatePath("/", "layout");
  redirect(`/host/kelompok/${classId}?info=${encodeURIComponent(info)}`);
}

/** Field `g:<enrollmentId>` berisi id kelompok tujuan ("" = belum berkelompok). */
export async function simpanPembagianAction(_p: State, fd: FormData): Promise<State> {
  const host = await assertCapability("group.manage");
  const pembagian: { enrollmentId: string; groupId: string | null }[] = [];
  for (const [key, val] of fd.entries()) {
    if (!key.startsWith("g:")) continue;
    pembagian.push({ enrollmentId: key.slice(2), groupId: String(val) || null });
  }
  return jalankan(async () => {
    const r = await terapkanPembagian(host, teks(fd, "classId"), pembagian);
    return k.host.kelompok.pembagianTersimpan(r.dipindah);
  });
}
