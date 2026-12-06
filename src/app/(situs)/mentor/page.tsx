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
import { Button, Chip, Empty, Notice, PageTitle, Textarea } from "@/components/ui";
import { Tabel } from "@/components/tabel";
import { DaftarSyarat } from "@/components/daftar-syarat";

export const metadata = { title: k.kurasi.mentorJudul };

export default async function MentorDashboard() {
  const user = await requireCapability("dashboard.mentor.read", "/mentor");
  const editable = can(user.role, "dashboard.mentor");
  // Kelompok yang masih berjalan di atas; yang sudah terkirim atau rapornya terbit di bawah.
  const urut = (g: Awaited<ReturnType<typeof mentorGroups>>[number]) =>
    g.classDecided ? 2 : g.status !== "berjalan" ? 1 : 0;
  const groups = (await mentorGroups(user)).sort((a, b) => urut(a) - urut(b));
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
            {!locked && (
              <DaftarSyarat
                judul={k.kurasi.syaratKirim}
                butir={[
                  { ok: !bukanKurasi, teks: k.kurasi.syarat.fase },
                  { ok: belumDiperiksa === 0, teks: k.kurasi.syarat.diperiksa(belumDiperiksa) },
                  {
                    ok: missing === 0,
                    teks: k.kurasi.syarat.catatan(g.members.length - missing, g.members.length),
                  },
                  { ok: null, teks: k.kurasi.syarat.pilihanMentor(g.pickCount, program.maxMentorPicks) },
                ]}
              />
            )}
            <Tabel
              label={g.group.name}
              kolom={k.kurasi.kolomMentor}
              kosong={g.members.length ? undefined : k.kurasi.belumAdaGrup}
            >
              {g.members.map((m) => (
                <tr key={m.enrollmentId}>
                  <td>
                    <Link href={`/kebun/${m.user.username}`} className="font-bold hover:underline">
                      {m.user.name}
                    </Link>
                    {m.stage && <p className="text-xs text-ink-soft">{m.stage}</p>}
                  </td>
                  <td className="min-w-72">
                    {m.works.length === 0 ? (
                      <p className="text-ink-soft">{k.kurasi.belumKarya}</p>
                    ) : (
                      <ul className="space-y-2">
                        {m.works.map((w) => (
                          <li key={w.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-cream p-2">
                            <Link
                              href={`/karya/${w.id}`}
                              className="min-w-0 flex-1 basis-40 font-semibold break-words hover:underline"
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
                  </td>
                  <td className="min-w-64">
                    {editable && !locked ? (
                      <ActionForm action={noteAction} className="space-y-2" okText={k.app.berhasil}>
                        <input type="hidden" name="enrollmentId" value={m.enrollmentId} />
                        <label className="sr-only" htmlFor={`note-${m.enrollmentId}`}>
                          {k.kurasi.catatan} {m.user.name}
                        </label>
                        <Textarea
                          id={`note-${m.enrollmentId}`}
                          name="note"
                          defaultValue={m.note}
                          placeholder={k.kurasi.catatanPlaceholder}
                          className="min-h-20 text-sm"
                        />
                        <div className="flex flex-wrap items-center gap-2">
                          <Button variant="secondary" className="min-h-9 px-4">
                            {k.kurasi.simpanCatatan}
                          </Button>
                          <Chip tone={m.note.trim() ? "mint" : "warn"}>
                            {m.note.trim() ? k.kurasi.catatanAda : k.kurasi.catatanBelum}
                          </Chip>
                        </div>
                      </ActionForm>
                    ) : (
                      <p className="max-w-sm whitespace-pre-line">{m.note || "–"}</p>
                    )}
                  </td>
                </tr>
              ))}
            </Tabel>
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
