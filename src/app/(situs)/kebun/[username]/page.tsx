import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { k } from "@/content/kamus";
import { ensureGarden, getGardenView, getUserByUsername, myTasteStatuses, recordVisit } from "@/features/kebun/service";
import { GardenApp } from "@/components/kebun3d/garden-app";
import { GardenFrame } from "@/components/kebun3d/garden-frame";
import { ButtonLink, Card } from "@/components/ui";

export async function generateMetadata({ params }: { params: Promise<{ username: string }> }) {
  return { title: k.kebun.temanJudul((await params).username) };
}

/** Kebun petani lain: hanya pohon yang sudah diperiksa, judul saja, minta izin mencicipi (SPEC §9.1). */
export default async function KebunTeman({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const viewer = await getCurrentUser();
  const owner = await getUserByUsername(username);
  if (!owner) notFound();
  if (viewer?.id === owner.id) redirect("/kebun");
  const g = await ensureGarden(owner.id);
  if (g.isPrivate && !(viewer && can(viewer.role, "group.readAll"))) {
    return (
      <Card className="mx-auto max-w-md text-center">
        <p>{k.kebun.kebunPrivat}</p>
        <ButtonLink href="/kebun" className="mt-4">
          {k.kebun.kembaliKeKebunku}
        </ButtonLink>
      </Card>
    );
  }
  const view = (await getGardenView(owner.id, viewer))!;
  await recordVisit(owner.id, viewer);
  const statuses = viewer
    ? await myTasteStatuses(
        viewer.id,
        view.trees.map((t) => t.id),
      )
    : {};
  return (
    <GardenFrame>
      <GardenApp
        view={view}
        wake={false}
        seedTypes={[]}
        methods={[]}
        friends={[]}
        tasteStatuses={statuses}
        viewerLoggedIn={!!viewer}
      />
    </GardenFrame>
  );
}
