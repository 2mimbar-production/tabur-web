import type { Role } from "@/db/schema";

export type ChannelAccess = {
  read: boolean;
  write: boolean;
  moderate: boolean;
  pin: boolean;
  /** Diisi nama fase bila petani hanya bisa membaca karena fase kelas (keputusan #104 Q2). */
  hanyaBacaFase?: string | null;
};

/**
 * Aturan chat (SPEC §4 & §10), murni tanpa basis data agar mudah dites.
 * - Forum: semua peserta kelas & staf menulis; host/owner memoderasi.
 * - Grup mentor: anggota menulis; mentor pemilik menulis+moderasi; pengampu/owner baca; host baca+moderasi.
 * - DM: hanya petani ↔ mentornya (anggota kanal).
 * - Meja mentor (keputusan #112): semua mentor kelas menjawab; petani kelas bertanya; host/owner memoderasi;
 *   pengampu membaca. Petani hanya menulis selama fase menulis (diatur lewat `faseHanyaBaca`).
 * - Fase kelas: selama `faseHanyaBaca`, petani hanya membaca forum dan grup (DM tetap terbuka).
 */
type Kind = "forum" | "group" | "dm" | "meja";

export function channelAccess(input: {
  kind: Kind;
  role: Role;
  isMember: boolean;
  isGroupMentor: boolean;
  /** Mentor yang memegang kelompok di kelas kanal ini (untuk Meja mentor). */
  isClassMentor?: boolean;
  /** Nama fase bila kelas sedang di fase hanya-baca untuk petani. */
  faseHanyaBaca?: string | null;
}): ChannelAccess {
  const a = aksesDasar(input);
  if (input.faseHanyaBaca && input.role === "petani" && input.kind !== "dm" && a.read && a.write)
    return { ...a, write: false, hanyaBacaFase: input.faseHanyaBaca };
  return a;
}

function aksesDasar(input: {
  kind: Kind;
  role: Role;
  isMember: boolean;
  isGroupMentor: boolean;
  isClassMentor?: boolean;
}) {
  const { kind, role, isMember, isGroupMentor } = input;
  const none = { read: false, write: false, moderate: false, pin: false };
  if (kind === "meja") {
    if (role === "host" || role === "owner") return { read: true, write: true, moderate: true, pin: true };
    if (role === "pengampu") return { read: true, write: false, moderate: false, pin: false };
    if (role === "mentor") return input.isClassMentor ? { read: true, write: true, moderate: true, pin: true } : none;
    if (role === "petani" && isMember) return { read: true, write: true, moderate: false, pin: false };
    return none;
  }
  if (kind === "forum") {
    const staff = role !== "petani";
    if (!isMember && !staff) return none;
    const mod = role === "host" || role === "owner";
    return { read: true, write: true, moderate: mod, pin: mod };
  }
  if (kind === "group") {
    if (isGroupMentor) return { read: true, write: true, moderate: true, pin: true };
    if (role === "host") return { read: true, write: false, moderate: true, pin: true };
    if (role === "pengampu" || role === "owner") return { read: true, write: false, moderate: false, pin: false };
    if (isMember) return { read: true, write: true, moderate: false, pin: false };
    return none;
  }
  // dm
  if (isMember) return { read: true, write: true, moderate: false, pin: false };
  return none;
}

/** Hapus pesan: pemilik pesan, atau yang punya hak moderasi di kanal itu. */
export function canDeleteMessage(access: ChannelAccess, isAuthor: boolean) {
  return isAuthor || access.moderate;
}
