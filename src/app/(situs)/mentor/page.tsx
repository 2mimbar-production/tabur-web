import Link from "next/link";
import { requireCapability } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { k, klasifikasi } from "@/content/kamus";
import { program } from "@/config/program";
import { mentorGroups } from "@/features/kurasi/service";
import { groupStage } from "@/features/kurasi/rules";
import { classificationAction, mentorPickAction, noteAction, sendToPengampuAction } from "@/features/kurasi/actions";
import { ActionForm } from "@/components/action-form";
import { Button, Card, Chip, Empty, Notice, PageTitle, Select, Textarea } from "@/components/ui";

export const metadata = { title: k.kurasi.mentorJudul };

export default async function MentorDashboard() {
  const user = await requireCapability("dashboard.mentor.read", "/mentor");
  const editable = can(user.role, "dashboard.mentor");
  const groups = await mentorGroups(user);

  return (
    <div className="space-y-6">
      <PageTitle title={k.kurasi.mentorJudul} lede={k.kurasi.mentorLede(program.maxMentorPicks)} />
      {!editable && <Notice>{k.kurasi.hanyaBaca}</Notice>}
      {groups.length === 0 && <Empty>{k.kurasi.belumAdaGrup}</Empty>}
      {groups.map((g) => {
        const locked = g.status !== "berjalan";
        const stage = groupStage(g.status, g.classDecided);
        const missing = g.members.filter((m) => !m.note.trim()).length;
        return (
          <section key={g.group.id} aria-labelledby={`g-${g.group.id}`} className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id={`g-${g.group.id}`} className="font-display text-2xl font-black">
                {g.group.name}
              </h2>
              <Chip>{g.cls.title}</Chip>
              <Chip tone="navy">
                {k.kurasi.mentor}: {g.mentorName}
              </Chip>
              <Chip tone={locked ? "warn" : "mint"}>{k.kurasi.statusGrup[stage]}</Chip>
              <span className="ml-auto text-sm font-semibold">
                {k.kurasi.pilihan(g.pickCount, program.maxMentorPicks)}
              </span>
            </div>
            {locked && <Notice tone="mint">{k.kurasi.terkirim}</Notice>}
            <ul className="grid gap-3 md:grid-cols-2">
              {g.members.map((m) => (
                <li key={m.enrollmentId}>
                  <Card className="space-y-3 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <Link href={`/kebun/${m.user.username}`} className="font-bold hover:underline">
                        {m.user.name}
                      </Link>
                      {m.stage && <span className="text-xs text-ink-soft">{m.stage}</span>}
                    </div>
                    {m.works.length === 0 ? (
                      <p className="text-sm text-ink-soft">{k.kurasi.belumKarya}</p>
                    ) : (
                      <ul className="space-y-2">
                        {m.works.map((w) => (
                          <li key={w.id} className="flex items-center gap-2 rounded-xl bg-cream p-2">
                            <Link
                              href={`/karya/${w.id}`}
                              className="min-w-0 flex-1 truncate text-sm font-semibold hover:underline"
                            >
                              {w.title}
                            </Link>
                            {editable && !locked ? (
                              <ActionForm action={mentorPickAction}>
                                <input type="hidden" name="workId" value={w.id} />
                                <input type="hidden" name="pick" value={w.mentorPick ? "0" : "1"} />
                                <Button
                                  variant={w.mentorPick ? "primary" : "secondary"}
                                  className="min-h-9 px-3"
                                  aria-pressed={w.mentorPick}
                                >
                                  {w.mentorPick ? `✓ ${k.kurasi.dipilih}` : k.kurasi.pilih}
                                </Button>
                              </ActionForm>
                            ) : (
                              w.mentorPick && <Chip>{k.kurasi.dipilih}</Chip>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                    {editable && !locked ? (
                      <ActionForm action={noteAction} className="space-y-2" okText={k.app.berhasil}>
                        <input type="hidden" name="enrollmentId" value={m.enrollmentId} />
                        <label className="text-xs font-semibold" htmlFor={`note-${m.enrollmentId}`}>
                          {k.kurasi.catatan} *
                        </label>
                        <Textarea
                          id={`note-${m.enrollmentId}`}
                          name="note"
                          defaultValue={m.note}
                          placeholder={k.kurasi.catatanPlaceholder}
                          className="min-h-20 text-sm"
                        />
                        <Button variant="secondary" className="min-h-9 px-4">
                          {k.kurasi.simpanCatatan}
                        </Button>
                      </ActionForm>
                    ) : (
                      <p className="rounded-xl bg-cream p-2 text-sm">
                        <b>{k.kurasi.catatan}:</b> {m.note || "–"}
                      </p>
                    )}
                    {editable && (
                      <ActionForm action={classificationAction} className="flex items-center gap-2">
                        <input type="hidden" name="enrollmentId" value={m.enrollmentId} />
                        <input type="hidden" name="path" value="/mentor" />
                        <label className="text-xs font-semibold" htmlFor={`cls-${m.enrollmentId}`}>
                          {k.kurasi.klasifikasi}
                        </label>
                        <Select
                          id={`cls-${m.enrollmentId}`}
                          name="classification"
                          defaultValue={m.classification ?? ""}
                          className="py-1.5 text-sm"
                        >
                          <option value="">{klasifikasi.belum}</option>
                          <option value="simpatisan">{klasifikasi.simpatisan}</option>
                          <option value="kader">{klasifikasi.kader}</option>
                          <option value="ahli">{klasifikasi.ahli}</option>
                        </Select>
                        <Button variant="ghost" className="min-h-9 px-3">
                          {k.app.simpan}
                        </Button>
                      </ActionForm>
                    )}
                  </Card>
                </li>
              ))}
            </ul>
            {editable && !locked && (
              <ActionForm action={sendToPengampuAction} className="flex flex-wrap items-center gap-3">
                <input type="hidden" name="groupId" value={g.group.id} />
                <Button disabled={missing > 0}>{k.kurasi.kirimPengampu}</Button>
                {missing > 0 && <span className="text-sm text-warn-ink">{k.kurasi.errors.catatanWajib(missing)}</span>}
              </ActionForm>
            )}
          </section>
        );
      })}
    </div>
  );
}
