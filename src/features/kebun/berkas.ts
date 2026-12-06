import "server-only";
import { eq } from "drizzle-orm";
import { db, type Tx } from "@/db";
import { workFiles, works, type User } from "@/db/schema";
import { k } from "@/content/kamus";
import { can } from "@/lib/auth/permissions";
import { program } from "@/config/program";

/**
 * Berkas asli karya (keputusan #111). Karya tetap berupa teks agar bisa dibaca di kebun:
 * Word (.docx) dan .txt diambil teksnya ke kotak isi, PDF hanya disimpan sebagai lampiran.
 * Berkas asli bisa diunduh penulis serta mentor, pengampu, host, owner; tidak tampil di kebun.
 * TODO(kursi-hikmah): di Kursi Hikmah sungguhan berkas diunggah di sana; kontrak pengiriman berkasnya belum ada.
 */

export class BerkasError extends Error {}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const e = k.berkas.errors;
type Jenis = (typeof program.berkasKarya.ekstensi)[number];

const MIME: Record<Jenis, string> = {
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  txt: "text/plain; charset=utf-8",
  pdf: "application/pdf",
};

/** Kenali jenis dari ekstensi lalu cocokkan tanda tangan isinya (bukan hanya nama berkas). */
export function jenisBerkas(name: string, bytes: Buffer): Jenis | null {
  const ext = name.toLowerCase().split(".").pop() as Jenis | undefined;
  if (!ext || !program.berkasKarya.ekstensi.includes(ext)) return null;
  if (ext === "pdf") return bytes.subarray(0, 5).toString("latin1") === "%PDF-" ? "pdf" : null;
  if (ext === "docx") return bytes[0] === 0x50 && bytes[1] === 0x4b ? "docx" : null; // arsip zip "PK"
  // txt: harus UTF-8 sah tanpa byte NUL
  if (bytes.includes(0)) return null;
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return "txt";
  } catch {
    return null;
  }
}

async function ambilTeks(jenis: Jenis, bytes: Buffer): Promise<string | null> {
  if (jenis === "pdf") return null;
  if (jenis === "txt") return new TextDecoder("utf-8").decode(bytes).replace(/^﻿/, "").replace(/\r\n?/g, "\n").trim();
  try {
    const mammoth = await import("mammoth");
    const r = await mammoth.extractRawText({ buffer: bytes });
    return r.value.replace(/\n{3,}/g, "\n\n").trim();
  } catch {
    throw new BerkasError(e.rusak);
  }
}

export async function simpanBerkasKarya(user: User, f: { name: string; bytes: Buffer }) {
  const name = f.name.trim().slice(0, 200) || "karya";
  if (f.bytes.length === 0) throw new BerkasError(e.kosong);
  if (f.bytes.length > program.berkasKarya.maksMb * 1024 * 1024)
    throw new BerkasError(e.besar(program.berkasKarya.maksMb));
  const jenis = jenisBerkas(name, f.bytes);
  if (!jenis) throw new BerkasError(e.jenis);
  const teks = await ambilTeks(jenis, f.bytes);
  const [row] = await db
    .insert(workFiles)
    .values({ userId: user.id, name, mime: MIME[jenis], bytes: f.bytes.length, data: f.bytes })
    .returning({ id: workFiles.id });
  return { id: row!.id, name, jenis, teks };
}

/** Tautkan berkas ke karya. Hanya berkas milik penulis karya itu sendiri; selain itu diabaikan. */
export async function tautkanBerkas(tx: Tx, workId: string, fileId: string | null | undefined, userId: string) {
  if (!fileId || !UUID.test(fileId)) return;
  const [f] = await tx.select({ userId: workFiles.userId }).from(workFiles).where(eq(workFiles.id, fileId)).limit(1);
  if (f?.userId !== userId) return;
  await tx.update(works).set({ fileId }).where(eq(works.id, workId));
}

/** Unduh berkas: penulis sendiri, atau peran yang membaca rapor (mentor, pengampu, host, owner). */
export async function bacaBerkas(user: User, id: string) {
  if (!UUID.test(id)) return null;
  const [f] = await db.select().from(workFiles).where(eq(workFiles.id, id)).limit(1);
  if (!f) return null;
  if (f.userId !== user.id && !can(user.role, "report.readAll")) return null;
  return f;
}
