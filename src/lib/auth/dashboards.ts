import type { Role } from "@/db/schema";
import { k } from "@/content/kamus";
import { can } from "./permissions";

/** Dashboard yang bisa dibuka sebuah peran (satu tautan "Dashboard" di menu Akun, SPEC §5). */
export function dashboardLinks(role: Role) {
  const out: { href: string; label: string }[] = [];
  if (can(role, "dashboard.mentor.read")) out.push({ href: "/mentor", label: k.nav.dashMentor });
  if (can(role, "dashboard.pengampu.read")) out.push({ href: "/pengampu", label: k.nav.dashPengampu });
  if (can(role, "dashboard.host")) out.push({ href: "/host", label: k.nav.dashHost });
  if (can(role, "dashboard.owner")) out.push({ href: "/owner", label: k.nav.dashOwner });
  return out;
}
