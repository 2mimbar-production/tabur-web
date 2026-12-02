import "server-only";
import { db, type Tx } from "@/db";
import { notifications } from "@/db/schema";
import { notifier, type PushMessage } from "@/integrations/push";

/**
 * Simpan notifikasi di kotak masuk Tabur lalu kirim lewat Notifier (web push).
 * Pemicu minimal (SPEC §7.5): pesan grup/DM, kelas terbuka, rapor terbit,
 * izin mencicipi disetujui, pengingat seminar H-1.
 */
export async function notify(userId: string, n: PushMessage, tx?: Tx) {
  await (tx ?? db).insert(notifications).values({ userId, ...n });
  // Push dikirim di luar transaksi; kegagalan push tidak membatalkan alur.
  notifier.send(userId, n).catch((e) => console.error("[notify] push gagal", e));
}

export async function notifyMany(userIds: string[], n: PushMessage, tx?: Tx) {
  if (userIds.length === 0) return;
  await (tx ?? db).insert(notifications).values(userIds.map((userId) => ({ userId, ...n })));
  for (const id of userIds) notifier.send(id, n).catch((e) => console.error("[notify] push gagal", e));
}
