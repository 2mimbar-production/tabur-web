import { requireUser } from "@/lib/auth/session";
import { k } from "@/content/kamus";
import { getGarden, incomingTasteRequests } from "@/features/kebun/service";
import { KebunClient } from "./kebun-client";

export const metadata = { title: k.nav.kebun };

export default async function KebunPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const user = await requireUser("/kebun");
  const [garden, requests] = await Promise.all([getGarden(user.id), incomingTasteRequests(user.id)]);
  const { tab } = await searchParams;
  return (
    <KebunClient
      garden={garden!}
      firstName={user.name.split(" ")[0]!}
      initialTab={tab === "izin" ? "izin" : tab === "pengaturan" ? "pengaturan" : "kegiatan"}
      requests={requests.map((r) => ({
        id: r.r.id,
        status: r.r.status,
        workTitle: r.w.title,
        requester: r.u.name,
        username: r.u.username,
      }))}
    />
  );
}
