import Link from "@/components/link";
import { requireCapability } from "@/lib/auth/session";
import { AjakanPertanyaanLive } from "@/components/ajakan-pertanyaan-live";
import { can } from "@/lib/auth/permissions";
import { k } from "@/content/kamus";
import { program } from "@/config/program";
import { FASE_KURASI } from "@/config/fase";
import { mentorGroups } from "@/features/kurasi/service";
import { groupStage } from "@/features/kurasi/rules";
import { mentorPickAction, noteAction, sendToPengampuAction } from "@/features/kurasi/actions";
import { ActionForm } from "@/components/action-form";
import { reviewWorkAction, takeWorkAction } from "@/features/kebun/actions";
import { kebun } from "@/config/kebun";
import { mentorReviewQueue } from "@/features/kebun/service";
import { tanggal } from "@/lib/format";
import { Button, Card, Chip, Empty, Notice, PageTitle, Textarea } from "@/components/ui";

export const metadata = { title: k.kurasi.mentorJudul };

export default async function MentorDashboard() {
  const user = await requireCapability("dashboard.mentor.read", "/mentor");
  const editable = can(user.role, "dashboard.mentor");
  const groups = await mentorGroups(user);
  const queue = editable ? await mentorReviewQueue(user) : { untukku: [], bersama: [] };

  return (
    <div className="space-y-6">
      <PageTitle title={k.kurasi.mentorJudul} lede={k.kurasi.mentorLede(program.maxMentorPicks)} />
      <AjakanPertanyaanLive user={user} />
      {editable && (
        <section aria-labelledby="antrean" className="space-y-3">
          <h2 id="antrean" className="font-display text-2xl font-black">
            {k.kurasi.antreanJudul}
          </h2>
          <p className="text-sm text-ink-soft">{k.kurasi.antreanLede}</p>
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-2">
              <h3 className="font-bold">
                {k.kurasi.tabUntukku} ({queue.untukku.length})
              </h3>
              {queue.untukku.length === 0 ? (
                <Empty>{k.kurasi.antreanKosong}</Empty>
              ) : (
                <ul className="space-y-2">
                  {queue.untukku.map((q) => (
                    <QueueItem key={q.w.id} q={q}>
                      <ActionForm action={reviewWorkAction}>
                        <input type="hidden" name="workId" value={q.w.id} />
                        <Button className="min-h-9">{k.kurasi.tandaiDiperiksa}</Button>
                      </ActionForm>
                    </QueueItem>
                  ))}
                </ul>
              )}
            </div>
            <div className="space-y-2">
              <h3 className="font-bold">
                {k.kurasi.tabBersama} ({queue.bersama.length})
              </h3>
              <p className="text-xs text-ink-soft">{k.kurasi.bersamaLede(kebun.hariSampaiAntreanBersama)}</p>
              {queue.bersama.length === 0 ? (
                <Empty>{k.kurasi.antreanKosong}</Empty>
              ) : (
                <ul className="space-y-2">
                  {queue.bersama.map((q) => (
                    <QueueItem key={q.w.id} q={q}>
                      <ActionForm action={takeWorkAction}>
                        <input type="hidden" name="workId" value={q.w.id} />
                        <Button variant="secondary" className="min-h-9">
                          {k.kurasi.ambil}
                        </Button>
                      </ActionForm>
                    </QueueItem>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      )}
      {!editable && <Notice>{k.kurasi.hanyaBaca}</Notice>}
      {groups.length === 0 && <Empty>{k.kurasi.belumAdaGrup}</Empty>}
      {groups.map((g) => {
        const locked = g.status !== "berjalan";
        const stage = groupStage(g.status, g.classDecided);
        const missing = g.members.filter((m) => !m.note.trim()).length;
        // Kirim hanya saat Fase Kurasi dan semua karya kelas kelompok sudah diperiksa (keputusan #104, C4).
        const belumDiperiksa = g.members.flatMap((m) => m.works).filter((w) => w.reviewStatus === "menunggu").length;
        const bukanKurasi = g.cls.phase !== FASE_KURASI;
        const alasan = bukanKurasi
          ? k.fase.errors.bukanKurasi
          : belumDiperiksa > 0
            ? k.fase.errors.belumDiperiksa(belumDiperiksa)
            : missing > 0
              ? k.kurasi.errors.catatanWajib(missing)
              : null;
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
                            {w.fileId && (
                              <a
                                href={`/api/berkas-karya/${w.fileId}`}
                                className="shrink-0 text-xs font-semibold text-green-700 underline"
                              >
                                {k.berkas.singkat}
                              </a>
                            )}
                            {w.reviewStatus === "menunggu" &&
                              (editable ? (
                                <ActionForm action={reviewWorkAction}>
                                  <input type="hidden" name="workId" value={w.id} />
                                  <Button variant="ghost" className="min-h-9 px-2 text-xs">
                                    {k.kurasi.tandaiDiperiksa}
                                  </Button>
                                </ActionForm>
                              ) : (
                                <Chip tone="warn">{k.karya.menunggu}</Chip>
                              ))}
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
                  </Card>
                </li>
              ))}
            </ul>
            {editable && !locked && (
              <ActionForm action={sendToPengampuAction} className="flex flex-wrap items-center gap-3">
                <input type="hidden" name="groupId" value={g.group.id} />
                <Button disabled={!!alasan}>{k.kurasi.kirimPengampu}</Button>
                {alasan && <span className="text-sm text-warn-ink">{alasan}</span>}
              </ActionForm>
            )}
          </section>
        );
      })}
    </div>
  );
}

function QueueItem({
  q,
  children,
}: {
  q: { w: { id: string; title: string; submittedAt: Date }; author: string; jenis: string | null };
  children: React.ReactNode;
}) {
  return (
    <li className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-white p-3">
      <div className="min-w-0 flex-1">
        <Link href={`/karya/${q.w.id}`} className="font-semibold hover:underline">
          {q.w.title}
        </Link>
        <p className="text-xs text-ink-soft">
          {k.karya.oleh(q.author)} · {q.jenis ?? "–"} · {tanggal(q.w.submittedAt)}
        </p>
      </div>
      {children}
    </li>
  );
}
