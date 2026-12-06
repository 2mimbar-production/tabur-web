import "server-only";
import { and, count, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  channelMembers,
  channels,
  classActivity,
  classes,
  groups,
  messages,
  users,
  type Enrollment,
} from "@/db/schema";
import { faseTerbuka } from "@/config/fase";
import { program } from "@/config/program";
import { loadKhClassroom } from "./kh-demo-progress";
import { hariFase } from "./fase";

/**
 * Data ruang kelas peserta (keputusan #104): fase kelas, kelompok dan mentor, kanal obrolan,
 * progres di Kursi Hikmah, dan apakah tugas fase sekarang sudah selesai (menunggu host).
 */
export async function ruangKelas(c: typeof classes.$inferSelect, e: Enrollment, userId: string) {
  const [kelompok, kanal, room, ide, perkenalan] = await Promise.all([
    e.groupId
      ? db
          .select({ name: groups.name, mentor: users.name })
          .from(groups)
          .innerJoin(users, eq(users.id, groups.mentorId))
          .where(eq(groups.id, e.groupId))
          .limit(1)
      : Promise.resolve([]),
    db
      .select({ id: channels.id, kind: channels.kind })
      .from(channels)
      .innerJoin(channelMembers, eq(channelMembers.channelId, channels.id))
      .where(and(eq(channels.classId, c.id), eq(channelMembers.userId, userId))),
    loadKhClassroom(e),
    db
      .select({ n: count() })
      .from(classActivity)
      .where(and(eq(classActivity.enrollmentId, e.id), eq(classActivity.type, "idea.submitted"))),
    db
      .select({ n: count() })
      .from(messages)
      .innerJoin(channels, eq(channels.id, messages.channelId))
      .where(and(eq(channels.classId, c.id), eq(channels.kind, "forum"), eq(messages.userId, userId))),
  ]);
  const watched = Object.values(room.videoPercent).filter((p) => p >= program.khVideoSelesaiPersen).length;
  const status = {
    video: { watched, total: room.progress.total },
    ide: ide[0]?.n ?? 0,
    karya: room.works.length,
    hadirLive: room.hadir.length,
    menyapa: (perkenalan[0]?.n ?? 0) > 0,
  };
  // Tugas fase sekarang sudah selesai → peserta menunggu host membuka fase berikutnya.
  const selesai: Record<typeof c.phase, boolean> = {
    persiapan: false,
    perkenalan: status.menyapa,
    materi: watched >= room.progress.total,
    live: status.hadirLive > 0,
    ide: status.ide > 0,
    menulis: status.karya > 0,
    kurasi: false,
    panen: false,
  };
  return {
    fase: c.phase,
    ...hariFase(c),
    kelompok: kelompok[0] ?? null,
    kanal: {
      forum: kanal.find((x) => x.kind === "forum")?.id ?? null,
      group: kanal.find((x) => x.kind === "group")?.id ?? null,
      dm: kanal.find((x) => x.kind === "dm")?.id ?? null,
      meja: kanal.find((x) => x.kind === "meja")?.id ?? null,
    },
    status,
    menungguHost: selesai[c.phase],
    terbuka: (f: typeof c.phase) => faseTerbuka(c.phase, f),
  };
}
