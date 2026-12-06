/**
 * Tiruan Kursi Hikmah (mode demo): "Langkahmu" di laman kelas.
 *
 * Lima langkah mengikuti laman kelas Kursi Hikmah. Statusnya dihitung dari data yang
 * sudah ada di Tabur (aktivitas kelas, karya, kurasi), bukan disimpan terpisah.
 * TODO(kursi-hikmah): bila Kursi Hikmah mengirim status langkah sendiri, pakai itu.
 */
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { classActivity, classCuration, groups, users, works } from "@/db/schema";
import { program } from "@/config/program";
import { k } from "@/content/kamus";

export const KH_STEPS = ["identitas", "video", "karya", "review", "terbit"] as const;
export type KhStepKey = (typeof KH_STEPS)[number];
export type KhStepState = "selesai" | "berjalan" | "belum";

export type KhProgressInput = {
  videoIds: string[];
  videoPercent: Record<string, number>;
  works: { reviewStatus: "menunggu" | "diperiksa" }[];
  ditetapkan: boolean;
  threshold?: number;
};

export function khProgress(i: KhProgressInput) {
  const threshold = i.threshold ?? program.khVideoSelesaiPersen;
  const watched = i.videoIds.filter((id) => (i.videoPercent[id] ?? 0) >= threshold).length;
  const total = i.videoIds.length;
  const adaKarya = i.works.length > 0;
  const direview = i.works.some((w) => w.reviewStatus === "diperiksa");

  const state: Record<KhStepKey, KhStepState> = {
    identitas: "selesai", // Profil Thālib sudah lengkap saat mendaftar (SPEC §6.1).
    video: watched >= total ? "selesai" : "belum",
    karya: adaKarya ? "selesai" : "belum",
    review: direview ? "selesai" : adaKarya ? "berjalan" : "belum",
    terbit: direview && i.ditetapkan ? "selesai" : "belum",
  };
  const steps = KH_STEPS.map((key) => ({ key, state: state[key] }));
  const idx = steps.findIndex((s) => s.state !== "selesai");
  const current: KhStepKey | null = idx === -1 ? null : steps[idx]!.key;
  if (current && state[current] === "belum") state[current] = "berjalan";

  return {
    steps: KH_STEPS.map((key) => ({ key, state: state[key] })),
    current,
    /** Nomor tahap yang sedang dijalani (1-based); 5 bila semua selesai. */
    tahap: idx === -1 ? KH_STEPS.length : idx + 1,
    /** Lebar bilah progres (0–100): langkah sebelum tahap sekarang sudah lewat. */
    persen: idx === -1 ? 100 : Math.round((idx / KH_STEPS.length) * 100),
    selesai: steps.filter((s) => s.state === "selesai").length,
    watched,
    total,
  };
}

export function khVideoIds() {
  return k.kh.modulList.flatMap((m) => m.video.map((v) => v.id));
}

/** Data laman kelas tiruan untuk satu pendaftaran (server). */
export async function loadKhClassroom(e: { id: string; classId: string; groupId: string | null }) {
  const [activity, myWorks, cur, mentor] = await Promise.all([
    db.select().from(classActivity).where(eq(classActivity.enrollmentId, e.id)).orderBy(desc(classActivity.occurredAt)),
    db
      .select({ id: works.id, title: works.title, reviewStatus: works.reviewStatus, submittedAt: works.submittedAt })
      .from(works)
      .where(and(eq(works.enrollmentId, e.id), eq(works.source, "kelas")))
      .orderBy(desc(works.submittedAt)),
    db
      .select({ status: classCuration.status })
      .from(classCuration)
      .where(eq(classCuration.classId, e.classId))
      .limit(1),
    e.groupId
      ? db
          .select({ name: users.name })
          .from(groups)
          .innerJoin(users, eq(users.id, groups.mentorId))
          .where(eq(groups.id, e.groupId))
          .limit(1)
      : Promise.resolve([] as { name: string }[]),
  ]);

  // Ide terakhir: dipakai untuk mengisi awal formulir karya (ide → karya, keputusan #110).
  const ideAkhir = activity.find((a) => a.type === "idea.submitted")?.data as
    { ayatRef?: string; bidang?: string; text?: string } | undefined;
  const videoPercent: Record<string, number> = {};
  const hadir = new Set<string>();
  for (const a of activity) {
    const d = a.data as { videoId?: string; percent?: number; sessionId?: string };
    if (a.type === "video.progress" && d.videoId)
      videoPercent[d.videoId] = Math.max(videoPercent[d.videoId] ?? 0, Number(d.percent ?? 0));
    if (a.type === "live.attended" && d.sessionId) hadir.add(d.sessionId);
  }

  return {
    progress: khProgress({
      videoIds: khVideoIds(),
      videoPercent,
      works: myWorks,
      ditetapkan: cur[0]?.status === "ditetapkan",
    }),
    videoPercent,
    hadir: [...hadir],
    works: myWorks,
    mentorName: mentor[0]?.name ?? null,
    ide: ideAkhir
      ? { ayatRef: ideAkhir.ayatRef ?? "", bidang: ideAkhir.bidang ?? "", text: ideAkhir.text ?? "" }
      : null,
    recent: activity.slice(0, 6),
    /** Waktu muat, untuk menandai sesi live yang sudah lewat. */
    now: Date.now(),
  };
}
