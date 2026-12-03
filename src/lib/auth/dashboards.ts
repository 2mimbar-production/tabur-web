import type { Role } from "@/db/schema";
import { k } from "@/content/kamus";
import { can } from "./permissions";

/**
 * Dashboard yang bisa dibuka sebuah peran (satu tautan "Dashboard" di menu Akun, SPEC §5).
 * `panitia`: user punya penugasan panitia seminar yang masih aktif (SPEC §6.1a).
 */
export function dashboardLinks(role: Role, opts: { panitia?: boolean } = {}) {
  const out: { href: string; label: string }[] = [];
  if (can(role, "dashboard.mentor.read")) out.push({ href: "/mentor", label: k.nav.dashMentor });
  if (can(role, "dashboard.pengampu.read")) out.push({ href: "/pengampu", label: k.nav.dashPengampu });
  if (can(role, "dashboard.host")) out.push({ href: "/host", label: k.nav.dashHost });
  if (can(role, "dashboard.owner")) out.push({ href: "/owner", label: k.nav.dashOwner });
  if (opts.panitia || can(role, "seminar.checkin")) out.push({ href: "/panitia", label: k.nav.dashPanitia });
  return out;
}
