import Link from "@/components/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { dashboardLinks } from "@/lib/auth/dashboards";
import { activeAssignments } from "@/features/panitia/service";
import { k } from "@/content/kamus";
import { Card, PageTitle } from "@/components/ui";

export const metadata = { title: k.nav.dashboard };

/** Satu pintu "Dashboard": langsung ke dashboard bila peran hanya punya satu. */
export default async function DashboardHub() {
  const user = await requireUser("/dashboard");
  const links = dashboardLinks(user.role, { panitia: (await activeAssignments(user.id)).length > 0 });
  if (links.length === 0) redirect("/akses-ditolak");
  // Peran utama dulu (mis. owner → /owner).
  const primary = { mentor: "/mentor", pengampu: "/pengampu", host: "/host", owner: "/owner", petani: "" }[user.role];
  if (links.length === 1) redirect(links[0]!.href);
  const ordered = [...links].sort((a, b) => (a.href === primary ? -1 : b.href === primary ? 1 : 0));
  return (
    <div className="mx-auto max-w-xl">
      <PageTitle title={k.nav.dashboard} lede={k.nav.dashboardLede} />
      <ul className="space-y-2">
        {ordered.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="block">
              <Card className="p-4 font-semibold hover:bg-mint">{l.label} →</Card>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
