import { program } from "@/config/program";

/** Aturan kurasi murni (SPEC §6.4) — mudah dites tanpa basis data. */

export type GroupState = "berjalan" | "dikirim_mentor";

export function canMentorPick(state: GroupState, currentPicks: number, pick: boolean): string | null {
  if (state !== "berjalan") return "terkunci";
  if (pick && currentPicks >= program.maxMentorPicks) return "batas";
  return null;
}

export function canSendToPengampu(state: GroupState, memberIds: string[], notes: Record<string, string | undefined>) {
  if (state !== "berjalan") return { ok: false as const, reason: "terkunci" as const, missing: [] as string[] };
  const missing = memberIds.filter((id) => !(notes[id] ?? "").trim());
  if (missing.length) return { ok: false as const, reason: "catatan" as const, missing };
  return { ok: true as const, reason: null, missing: [] as string[] };
}

export function canPengampuPick(decided: boolean, currentPicks: number, pick: boolean): string | null {
  if (decided) return "terkunci";
  if (pick && currentPicks >= program.maxPengampuPicks) return "batas";
  return null;
}

/** State per kelompok: berjalan → dikirim_mentor → ditetapkan_pengampu → rapor_terbit. */
export function groupStage(groupStatus: GroupState, classDecided: boolean) {
  if (classDecided) return "rapor_terbit" as const;
  return groupStatus;
}
