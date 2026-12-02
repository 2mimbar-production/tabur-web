import type { Role } from "@/db/schema";

export type ChannelAccess = { read: boolean; write: boolean; moderate: boolean; pin: boolean };

/**
 * Aturan chat (SPEC §4 & §10), murni tanpa basis data agar mudah dites.
 * - Forum: semua peserta kelas & staf menulis; host/owner memoderasi.
 * - Grup mentor: anggota menulis; mentor pemilik menulis+moderasi; pengampu/owner baca; host baca+moderasi.
 * - DM: hanya petani ↔ mentornya (anggota kanal).
 */
export function channelAccess(input: {
  kind: "forum" | "group" | "dm";
  role: Role;
  isMember: boolean;
  isGroupMentor: boolean;
}): ChannelAccess {
  const { kind, role, isMember, isGroupMentor } = input;
  const none = { read: false, write: false, moderate: false, pin: false };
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
