import { requireUser } from "@/lib/auth/session";
import { k } from "@/content/kamus";
import {
  friendGardens,
  getGardenView,
  incomingTasteRequests,
  listMethods,
  listSeedTypes,
  recordVisit,
} from "@/features/kebun/service";
import { GardenApp } from "@/components/kebun3d/garden-app";
import { GardenFrame } from "@/components/kebun3d/garden-frame";

export const metadata = { title: k.nav.kebun };

export default async function KebunPage({ searchParams }: { searchParams: Promise<{ perluas?: string }> }) {
  const user = await requireUser("/kebun");
  // Hitung status pekerja SEBELUM kunjungan dicatat, supaya animasi bangun terlihat.
  const view = (await getGardenView(user.id, user))!;
  await recordVisit(user.id, user);
  const [types, methods, friends, requests] = await Promise.all([
    listSeedTypes(),
    listMethods(),
    friendGardens(user),
    incomingTasteRequests(user.id),
  ]);
  const sp = await searchParams;
  return (
    <GardenFrame>
      <GardenApp
        view={{ ...view, workerAsleep: view.workerAsleep }}
        wake={view.workerAsleep}
        seedTypes={types.map((t) => ({ bidang: t.bidang, name: t.name }))}
        methods={methods.map((m) => m.name)}
        friends={friends.map((f) => ({ name: f.name, username: f.username, pohon: Number(f.pohon) }))}
        requests={requests.map((r) => ({ id: r.r.id, status: r.r.status, workTitle: r.w.title, requester: r.u.name }))}
        viewerLoggedIn
        openExpand={sp.perluas === "1"}
      />
    </GardenFrame>
  );
}
