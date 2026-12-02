/**
 * Hak akses per peran (SPEC §4). Dipakai di server; tombol di UI hanya
 * disembunyikan sebagai kenyamanan, bukan pengaman.
 */
import type { Role } from "@/db/schema";

export const ROLES: Role[] = ["petani", "mentor", "pengampu", "host", "owner"];

export type Capability =
  | "dashboard.mentor" // kelola kelompok sendiri
  | "dashboard.mentor.read" // baca semua kelompok
  | "dashboard.pengampu"
  | "dashboard.pengampu.read"
  | "dashboard.host"
  | "dashboard.owner"
  | "forum.moderate"
  | "group.moderate"
  | "group.readAll"
  | "etalase.publish"
  | "seminar.checkin"
  | "content.manage"
  | "enrollment.manualOpen"
  | "roles.manage"
  | "system.settings"
  | "classification.edit"
  | "report.readAll";

const matrix: Record<Capability, Role[]> = {
  "dashboard.mentor": ["mentor"],
  "dashboard.mentor.read": ["mentor", "host", "owner"],
  "dashboard.pengampu": ["pengampu"],
  "dashboard.pengampu.read": ["pengampu", "host", "owner"],
  "dashboard.host": ["host", "owner"],
  "dashboard.owner": ["owner"],
  "forum.moderate": ["host", "owner"],
  "group.moderate": ["host"],
  "group.readAll": ["pengampu", "host", "owner"],
  "etalase.publish": ["host", "owner"],
  "seminar.checkin": ["host", "owner"],
  "content.manage": ["host", "owner"],
  "enrollment.manualOpen": ["host", "owner"],
  "roles.manage": ["owner"],
  "system.settings": ["owner"],
  "classification.edit": ["mentor", "owner"],
  "report.readAll": ["mentor", "pengampu", "host", "owner"],
};

export function can(role: Role | null | undefined, cap: Capability): boolean {
  if (!role) return false;
  return matrix[cap].includes(role);
}

export class ForbiddenError extends Error {
  constructor(message = "Kamu tidak punya akses untuk aksi ini.") {
    super(message);
    this.name = "ForbiddenError";
  }
}
