import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { k } from "@/content/kamus";
import { getGarden, getUserByUsername, myTasteStatuses } from "@/features/kebun/service";
import { requestTasteAction } from "@/features/kebun/actions";
import { GardenScene } from "@/components/kebun/garden-scene";
import { Button, Card, Chip, Notice, PageTitle } from "@/components/ui";
import { IconFruit } from "@/components/icons";

export async function generateMetadata({ params }: { params: Promise<{ username: string }> }) {
  return { title: k.kebun.temanJudul((await params).username) };
}

/** Kebun petani lain: hanya judul buah + minta izin mencicipi (SPEC §9 butir 5). */
export default async function KebunTeman({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const viewer = await getCurrentUser();
  const owner = await getUserByUsername(username);
  if (!owner) notFound();
  if (viewer?.id === owner.id) redirect("/kebun");
  const staff = viewer && can(viewer.role, "group.readAll");
  if (owner.gardenPrivate && !staff) {
    return <Notice>{k.kebun.kebunPrivat}</Notice>;
  }
  const garden = (await getGarden(owner.id))!;
  const fruits = garden.plants.flatMap((p) => p.fruits.map((f) => ({ ...f, type: p.type.name })));
  const statuses = viewer
    ? await myTasteStatuses(
        viewer.id,
        fruits.map((f) => f.id),
      )
    : {};
  const first = owner.name.split(" ")[0]!;

  return (
    <div>
      <PageTitle title={k.kebun.temanJudul(first)} lede={k.kebun.temanLede} />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <GardenScene
          name={first}
          plants={garden.plants
            .filter((p) => p.plotIndex !== null)
            .map((p) => ({
              plotIndex: p.plotIndex!,
              stage: p.stage,
              shape: p.type.shape,
              leafColor: p.type.leafColor,
              fruitColor: p.type.fruitColor,
              fruitCount: p.fruits.length,
              label: p.type.name,
            }))}
        />
        <Card>
          <h2 className="mb-3 font-bold">{k.kebun.buahJudul}</h2>
          {fruits.length === 0 ? (
            <p className="text-sm text-ink-soft">{k.kebun.belumBerbuah}</p>
          ) : (
            <ul className="space-y-2">
              {fruits.map((f) => {
                const st = statuses[f.id];
                return (
                  <li key={f.id} className="rounded-xl border border-line p-3">
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      <IconFruit size={18} /> {f.title}
                    </div>
                    <div className="mt-2">
                      {staff || st === "diizinkan" ? (
                        <Link href={`/karya/${f.id}`} className="text-sm font-semibold text-green-700 underline">
                          {k.kebun.bacaBuah}
                        </Link>
                      ) : st ? (
                        <Chip tone={st === "ditolak" ? "red" : "warn"}>
                          {k.kebun.izinStatus[st as "menunggu" | "ditolak"]}
                        </Chip>
                      ) : viewer ? (
                        <form action={requestTasteAction}>
                          <input type="hidden" name="workId" value={f.id} />
                          <input type="hidden" name="username" value={username} />
                          <Button variant="secondary" className="min-h-9 px-4">
                            {k.kebun.mintaIzin}
                          </Button>
                        </form>
                      ) : (
                        <Link
                          href={`/masuk?lanjut=/kebun/${username}`}
                          className="text-sm font-semibold text-green-700 underline"
                        >
                          {k.nav.masuk}
                        </Link>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
