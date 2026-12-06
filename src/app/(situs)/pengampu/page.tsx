import Link from "@/components/link";
import { requireCapability } from "@/lib/auth/session";
import { AjakanPertanyaanLive } from "@/components/ajakan-pertanyaan-live";
import { can } from "@/lib/auth/permissions";
import { k } from "@/content/kamus";
import { program } from "@/config/program";
import { pengampuView } from "@/features/kurasi/service";
import { decideAction, pengampuPickAction } from "@/features/kurasi/actions";
import { ActionForm } from "@/components/action-form";
import { Button, Card, Chip, Empty, Notice, PageTitle } from "@/components/ui";

export const metadata = { title: k.kurasi.pengampuJudul };

export default async function PengampuDashboard() {
  const user = await requireCapability("dashboard.pengampu.read", "/pengampu");
  const editable = can(user.role, "dashboard.pengampu");
  const view = await pengampuView();

  return (
    <div className="space-y-8">
      <PageTitle title={k.kurasi.pengampuJudul} lede={k.kurasi.pengampuLede(program.maxPengampuPicks)} />
      <AjakanPertanyaanLive user={user} />
      {!editable && <Notice>{k.kurasi.hanyaBaca}</Notice>}
      {view.map((v) => {
        const picks = v.picks.filter((p) => p.pengampuPick).length;
        const pendingGroups = v.groups.filter((g) => g.status !== "dikirim_mentor").length;
        return (
          <section key={v.cls.id} className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-2xl font-black">{v.cls.title}</h2>
              <Chip tone={v.decided ? "warn" : "mint"}>
                {v.decided ? k.kurasi.statusGrup.rapor_terbit : k.kurasi.statusGrup.berjalan}
              </Chip>
              <span className="ml-auto text-sm font-semibold">{k.kurasi.pilihan(picks, program.maxPengampuPicks)}</span>
            </div>
            <ul className="flex flex-wrap gap-2">
              {v.groups.map((g) => (
                <li key={g.id}>
                  <Chip tone={g.status === "dikirim_mentor" ? "mint" : "warn"}>
                    {g.name} · {g.mentorName}: {k.kurasi.statusGrup[g.status]}
                  </Chip>
                </li>
              ))}
            </ul>
            {v.decided && <Notice tone="mint">{k.kurasi.ditetapkan}</Notice>}
            {v.picks.length === 0 ? (
              <Empty>{k.kurasi.belumAdaPilihan}</Empty>
            ) : (
              <ul className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {v.picks.map((p) => (
                  <li key={p.id}>
                    <Card className="flex h-full flex-col p-4">
                      <Chip className="self-start">{p.groupName}</Chip>
                      <h3 className="mt-2 font-bold">{p.title}</h3>
                      <p className="text-xs text-ink-soft">{k.karya.oleh(p.author)}</p>
                      <p className="mt-2 line-clamp-3 flex-1 text-sm">{p.excerpt}</p>
                      <div className="mt-3 flex items-center gap-2">
                        <Link href={`/karya/${p.id}`} className="text-sm font-semibold text-green-700 underline">
                          {k.kurasi.baca}
                        </Link>
                        {editable && !v.decided ? (
                          <ActionForm action={pengampuPickAction} className="ml-auto">
                            <input type="hidden" name="workId" value={p.id} />
                            <input type="hidden" name="pick" value={p.pengampuPick ? "0" : "1"} />
                            <Button
                              variant={p.pengampuPick ? "primary" : "secondary"}
                              className="min-h-9 px-3"
                              aria-pressed={p.pengampuPick}
                            >
                              {p.pengampuPick ? `✓ ${k.kurasi.dipilih}` : k.kurasi.pilih}
                            </Button>
                          </ActionForm>
                        ) : (
                          p.pengampuPick && (
                            <Chip tone="warn" className="ml-auto">
                              {k.kurasi.dipilih}
                            </Chip>
                          )
                        )}
                      </div>
                    </Card>
                  </li>
                ))}
              </ul>
            )}
            {editable && !v.decided && (
              <ActionForm action={decideAction} className="flex flex-wrap items-center gap-3">
                <input type="hidden" name="classId" value={v.cls.id} />
                <Button disabled={pendingGroups > 0}>{k.kurasi.tetapkan}</Button>
                {pendingGroups > 0 && (
                  <span className="text-sm text-warn-ink">{k.kurasi.errors.mentorBelumKirim(pendingGroups)}</span>
                )}
              </ActionForm>
            )}
          </section>
        );
      })}
    </div>
  );
}
