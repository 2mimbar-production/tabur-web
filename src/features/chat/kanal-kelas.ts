import "server-only";
import { and, asc, eq } from "drizzle-orm";
import type { Tx } from "@/db";
import { channelMembers, channels, classes } from "@/db/schema";
import { k } from "@/content/kamus";

/**
 * Kanal milik seluruh kelas: forum umum dan Meja mentor (keputusan #112).
 * Dibuat saat pertama dibutuhkan, sehingga kelas yang dibuat host juga punya forum dan meja.
 */
export async function pastikanKanalKelas(tx: Tx, classId: string) {
  // Kunci baris kelas supaya dua proses tidak membuat kanal ganda.
  await tx.select({ id: classes.id }).from(classes).where(eq(classes.id, classId)).for("update");
  const ada = await tx
    .select()
    .from(channels)
    .where(and(eq(channels.classId, classId)))
    .orderBy(asc(channels.createdAt));
  const forum =
    ada.find((c) => c.kind === "forum") ??
    (await tx.insert(channels).values({ kind: "forum", name: k.chat.namaForum, classId }).returning())[0]!;
  const meja =
    ada.find((c) => c.kind === "meja") ??
    (await tx.insert(channels).values({ kind: "meja", name: k.chat.namaMeja, classId }).returning())[0]!;
  return { forum, meja };
}

/** Masukkan pengguna ke forum dan Meja mentor kelas. */
export async function gabungKanalKelas(tx: Tx, classId: string, userId: string, role: "anggota" | "mentor") {
  const { forum, meja } = await pastikanKanalKelas(tx, classId);
  await tx
    .insert(channelMembers)
    .values([
      { channelId: forum.id, userId, role },
      { channelId: meja.id, userId, role },
    ])
    .onConflictDoNothing();
}
