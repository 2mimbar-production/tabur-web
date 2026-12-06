import Link from "@/components/link";
import { notFound } from "next/navigation";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { seedTypes } from "@/db/schema";
import { requireUser } from "@/lib/auth/session";
import { k } from "@/content/kamus";
import { listMethods } from "@/features/kebun/service";
import { getClassBySlug, getEnrollment } from "@/features/kelas/service";
import { loadKhClassroom, type KhStepKey } from "@/features/kelas/kh-demo-progress";
import { cx } from "@/components/ui";
import { program } from "@/config/program";
import { FASE_IDE, FASE_KARYA, faseTerbuka } from "@/config/fase";
import {
  IconArrowRight,
  IconBell,
  IconCheckCircle,
  IconChevron,
  IconCircle,
  IconCircleDot,
  IconGradCap,
  IconLock,
} from "@/components/icons";
import { IdeForm, KaryaForm, SesiItem, StageForm, VideoItem } from "./kh-panels";
import { khBtn, khCard as card } from "./kh-style";

export const metadata = { title: k.kh.nama };

/**
 * Tiruan laman kelas Kursi Hikmah (mode demo, SPEC §5). Tata letaknya meniru laman kelas
 * Kursi Hikmah: header putih, pita judul abu, kartu langkah aktif, materi kelas,
 * "Langkahmu", dan "Sharing session". Setiap aksi tetap memanggil webhook Tabur.
 */
export default async function KhRuangKelas({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await requireUser(`/demo/kursi-hikmah/${slug}`);
  const c = await getClassBySlug(slug);
  if (!c) notFound();
  const e = await getEnrollment(c.id, user.id);
  const terbuka = e?.status === "terbuka";
  // Bagian ruang kelas mengikuti fase kelas di Tabur (keputusan #104). TODO(kursi-hikmah): KH sungguhan membaca fase ini.
  const buka = {
    materi: faseTerbuka(c.phase, "materi"),
    live: faseTerbuka(c.phase, "live"),
    ide: FASE_IDE.includes(c.phase),
    karya: FASE_KARYA.includes(c.phase),
  };
  const fe = k.fase.errors;

  const [types, methods, room] = await Promise.all([
    db.select({ bidang: seedTypes.bidang, name: seedTypes.name }).from(seedTypes).orderBy(asc(seedTypes.bidang)),
    listMethods(),
    terbuka && e ? loadKhClassroom(e) : null,
  ]);

  return (
    <>
      <KhHeader name={user.name} />
      <p className="bg-warn-bg px-4 py-1 text-center text-xs text-warn-ink">{k.kh.tiruan}</p>

      <section className="border-b border-kh-line bg-kh-band">
        <div className="mx-auto max-w-[1180px] px-4 py-6 sm:px-[54px] sm:py-8">
          <div className="flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-kh-amber-line bg-white/60 px-3 py-1 text-[11px] font-semibold text-kh-amber-ink">
              <IconGradCap size={13} strokeWidth={1.8} />
              {k.kh.ruangBelajar}
            </span>
            <span className="inline-flex items-center rounded-full border border-kh-line bg-white px-2.5 py-1 text-[10px] font-semibold text-kh-muted">
              {k.kh.lencana}
            </span>
          </div>
          <h1 className="mt-4 text-[26px] leading-tight font-bold tracking-tight text-kh-ink">{c.title}</h1>
        </div>
      </section>

      <main className="mx-auto max-w-[1180px] px-4 py-6 sm:px-[54px] sm:py-9">
        {!room ? (
          <div className={cx(card, "p-6 text-kh-ink")}>{k.kh.belumTerdaftar}</div>
        ) : (
          <div className="grid grid-cols-[minmax(0,1fr)] gap-6 min-[880px]:grid-cols-[minmax(0,1fr)_270px] min-[880px]:gap-[34px] xl:grid-cols-[minmax(0,1fr)_320px]">
            <div className="space-y-7">
              <StatusCard room={room} />

              <section id="materi" className="scroll-mt-6">
                <div className="mb-3 flex items-baseline justify-between gap-3">
                  <h2 className="text-base font-semibold text-kh-ink">{k.kh.materiKelas}</h2>
                  <span className="text-xs text-kh-muted">
                    {k.kh.videoDitonton(room.progress.watched, room.progress.total)}
                  </span>
                </div>
                {!buka.materi ? (
                  <Terkunci teks={fe.videoTutup} />
                ) : (
                  <div className="space-y-3">
                    {k.kh.modulList.map((m, i) => (
                      <details key={m.judul} open className={cx(card, "group/m overflow-hidden")}>
                        <summary className="flex min-h-10 cursor-pointer list-none items-center gap-4 px-4 py-2.5 sm:gap-6 sm:px-5 [&::-webkit-details-marker]:hidden">
                          <span className="w-3 text-[13px] text-kh-muted">{i + 1}</span>
                          <span className="min-w-0 flex-1 text-[13px] font-semibold text-kh-ink">{m.judul}</span>
                          <span className="text-[11px] text-kh-muted">{k.kh.jumlahMateri(m.video.length)}</span>
                          <IconChevron
                            size={14}
                            className="text-kh-muted transition group-open/m:rotate-180"
                            strokeWidth={1.8}
                          />
                        </summary>
                        {m.video.map((v) => (
                          <VideoItem
                            key={v.id}
                            slug={c.slug}
                            video={v}
                            percent={room.videoPercent[v.id] ?? 0}
                            watched={(room.videoPercent[v.id] ?? 0) >= program.khVideoSelesaiPersen}
                          />
                        ))}
                      </details>
                    ))}
                  </div>
                )}
              </section>

              <section id="tugas" className="scroll-mt-6">
                <h2 className="mb-3 text-base font-semibold text-kh-ink">{k.kh.tugasKelas}</h2>
                <div className="space-y-3">
                  <details open className={cx(card, "group/t overflow-hidden")}>
                    <TugasSummary judul={k.kh.ideJudul} />
                    <div className="border-t border-kh-line px-4 py-4 sm:px-5">
                      {buka.ide ? <IdeForm slug={c.slug} bidang={types} /> : <Terkunci teks={fe.ideTutup} />}
                    </div>
                  </details>
                  <details open id="karya" className={cx(card, "group/t scroll-mt-6 overflow-hidden")}>
                    <TugasSummary judul={k.kh.karyaJudul} />
                    <div className="space-y-5 border-t border-kh-line px-4 py-4 sm:px-5">
                      <div>
                        <h3 className="mb-2 text-[13px] font-semibold text-kh-ink">{k.kh.karyaTerkirim}</h3>
                        {room.works.length === 0 ? (
                          <p className="text-[13px] text-kh-muted">{k.kh.belumAdaKarya}</p>
                        ) : (
                          <ul className="space-y-2">
                            {room.works.map((w) => (
                              <li
                                key={w.id}
                                className="flex items-center justify-between gap-3 rounded-[10px] bg-kh-band px-3 py-2"
                              >
                                <span className="min-w-0 truncate text-[13px] text-kh-ink">{w.title}</span>
                                <ReviewBadge status={w.reviewStatus} />
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                      {buka.karya ? (
                        <KaryaForm slug={c.slug} bidang={types} methods={methods.map((m) => m.name)} ide={room.ide} />
                      ) : (
                        <Terkunci teks={fe.karyaTutup} />
                      )}
                    </div>
                  </details>
                </div>
              </section>
            </div>

            <aside className="space-y-5">
              <Langkahmu
                steps={room.progress.steps}
                selesai={room.progress.selesai}
                watched={room.progress.watched}
                total={room.progress.total}
              />

              <section className={cx(card, "p-[17px]")}>
                <h2 className="text-sm font-semibold text-kh-ink">{k.kh.sharingSession}</h2>
                {buka.live ? (
                  <Sesi slug={c.slug} hadir={room.hadir} now={room.now} />
                ) : (
                  <Terkunci teks={fe.liveTutup} />
                )}
              </section>

              <section className={cx(card, "p-[17px]")}>
                <h2 className="mb-3 text-sm font-semibold text-kh-ink">{k.chat.judul}</h2>
                <iframe
                  src="/embed/chat"
                  title={k.chat.judul}
                  className="h-96 w-full rounded-xl border border-kh-line"
                />
              </section>

              <section className={cx(card, "p-[17px]")}>
                <h2 className="mb-3 text-sm font-semibold text-kh-ink">{k.kh.saran}</h2>
                <ul className="space-y-2">
                  {k.kh.saranList.map((s) => (
                    <li key={s} className="rounded-[10px] bg-kh-band px-3 py-2 text-[13px] text-kh-ink">
                      {s} <span className="text-xs text-kh-muted">({k.app.contoh})</span>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="rounded-[16px] border border-dashed border-warn bg-warn-bg/40 p-[17px]">
                <h2 className="text-sm font-semibold text-kh-ink">{k.kh.panelDemo}</h2>
                <p className="mb-4 text-xs text-kh-muted">{k.kh.panelDemoLede}</p>
                <StageForm slug={c.slug} stage={e!.stage} />
                <h3 className="mt-5 mb-2 text-sm font-semibold text-kh-ink">{k.kh.aktivitasTerakhir}</h3>
                <ul className="space-y-1 text-sm">
                  {room.recent.map((r) => (
                    <li key={r.id} className="flex justify-between gap-2">
                      <code className="text-xs">{r.type}</code>
                      <span className="text-xs text-kh-muted">{r.occurredAt.toLocaleString("id-ID")}</span>
                    </li>
                  ))}
                </ul>
              </section>
            </aside>
          </div>
        )}
      </main>
    </>
  );
}

function Terkunci({ teks }: { teks: string }) {
  return (
    <p className={cx(card, "flex items-center gap-2 p-4 text-[13px] text-kh-muted")}>
      <IconLock size={14} />
      {teks}
    </p>
  );
}

function KhHeader({ name }: { name: string }) {
  return (
    <header className="sticky top-0 z-20 border-b border-kh-line bg-white">
      <div className="mx-auto flex h-[60px] max-w-[1180px] items-center gap-4 px-4 sm:px-[54px]">
        <span className="flex items-center gap-2" aria-label={k.kh.nama}>
          <KhMark />
          <span className="text-base font-bold tracking-tight text-kh-ink">{k.kh.logo}</span>
        </span>
        <nav className="ml-8 hidden items-center gap-7 text-[13px] md:flex" aria-label={k.kh.nama}>
          {k.kh.nav.map((n) => (
            <span
              key={n}
              aria-current={n === k.kh.navAktif ? "page" : undefined}
              className={n === k.kh.navAktif ? "font-semibold text-kh-ink" : "text-kh-muted"}
            >
              {n}
            </span>
          ))}
        </nav>
        <span className="ml-auto text-kh-ink" aria-label={k.kh.notifikasi} role="img">
          <IconBell size={18} strokeWidth={1.6} />
        </span>
        <details className="relative">
          <summary
            className="flex cursor-pointer list-none items-center gap-1 [&::-webkit-details-marker]:hidden"
            aria-label={k.kh.menuAkun}
          >
            <span className="grid size-[30px] place-items-center rounded-full bg-[#fdf0cc] text-xs font-semibold text-kh-amber-ink">
              {name.trim().charAt(0).toUpperCase()}
            </span>
            <IconChevron size={12} className="text-kh-muted" strokeWidth={1.8} />
          </summary>
          <div className="absolute right-0 mt-2 w-56 rounded-xl border border-kh-line bg-white p-2 shadow-lg">
            <p className="truncate px-3 py-2 text-sm text-kh-muted">{name}</p>
            <Link
              href="/kebun"
              className="block rounded-lg px-3 py-2 text-sm font-semibold text-kh-ink hover:bg-kh-band"
            >
              ← {k.kh.kembaliKeTabur}
            </Link>
          </div>
        </details>
      </div>
    </header>
  );
}

/** Logo tiruan (kotak bergaris dengan huruf K), bukan aset asli Kursi Hikmah. */
function KhMark() {
  return (
    <svg width="25" height="25" viewBox="0 0 34 34" aria-hidden className="shrink-0">
      <rect x="1.5" y="1.5" width="31" height="31" fill="none" stroke="#1a1a1a" strokeWidth="3" />
      <rect x="7" y="7" width="5" height="20" fill="#1a1a1a" />
      <path d="M12 17 23 7h5L17 17l11 10h-5z" fill="#1a1a1a" />
    </svg>
  );
}

type Room = NonNullable<Awaited<ReturnType<typeof loadKhClassroom>>>;

function StatusCard({ room }: { room: Room }) {
  const { progress, mentorName } = room;
  const key = progress.current ?? "selesai";
  const kartu = k.kh.kartu[key === "identitas" ? "video" : key];
  const href = key === "video" || key === "identitas" ? "#materi" : "#karya";
  const sudahKarya = room.works.length > 0;
  return (
    <section className={cx(card, "p-4 sm:p-[18px]")}>
      <div className="flex flex-col gap-4 sm:flex-row sm:gap-3.5">
        <div className="aspect-video w-full shrink-0 rounded-[10px] bg-[#f1f1f1] sm:aspect-auto sm:h-20 sm:w-[142px]" />
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold text-kh-amber-ink">{kartu.label}</p>
          <h2 className="mt-0.5 text-base font-semibold tracking-tight text-kh-ink">{kartu.judul}</h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[#4a4a4a]">{kartu.isi}</p>
          <div className="mt-3.5 flex items-center gap-2.5">
            <div
              className="h-1 flex-1 overflow-hidden rounded-full bg-[#eeeeee]"
              role="progressbar"
              aria-valuenow={progress.persen}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={k.kh.tahapDari(progress.tahap, progress.steps.length)}
            >
              <div className="h-full rounded-full bg-kh-amber" style={{ width: `${progress.persen}%` }} />
            </div>
            <span className="text-[11px] whitespace-nowrap text-kh-ink">
              {k.kh.tahapDari(progress.tahap, progress.steps.length)}
            </span>
          </div>
        </div>
      </div>
      <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-stretch">
        <div className="flex min-h-[34px] flex-1 items-center justify-between gap-3 rounded-[10px] bg-kh-band px-2.5 py-1">
          {sudahKarya ? (
            <>
              <span className="truncate text-xs text-kh-ink">{mentorName ?? k.kh.mentorBelumAda}</span>
              <ReviewBadge status={room.works.some((w) => w.reviewStatus === "diperiksa") ? "diperiksa" : "menunggu"} />
            </>
          ) : (
            <span className="text-xs text-kh-muted">{k.kh.videoDitonton(progress.watched, progress.total)}</span>
          )}
        </div>
        <a href={href} className={cx(khBtn, "min-h-[30px] px-3.5")}>
          {kartu.cta} <IconArrowRight size={13} strokeWidth={2.4} />
        </a>
      </div>
    </section>
  );
}

function ReviewBadge({ status }: { status: "menunggu" | "diperiksa" }) {
  return (
    <span
      className={cx(
        "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold",
        status === "menunggu" ? "bg-[#fff1d6] text-[#c46a00]" : "bg-[#eaf5e1] text-green-700",
      )}
    >
      {k.kh.karyaStatus[status]}
    </span>
  );
}

function Langkahmu({
  steps,
  selesai,
  watched,
  total,
}: {
  steps: { key: KhStepKey; state: "selesai" | "berjalan" | "belum" }[];
  selesai: number;
  watched: number;
  total: number;
}) {
  const L = k.kh.langkah;
  const meta = (key: KhStepKey, state: string): string => {
    if (key === "video") return L.video.meta(watched, total);
    const l = L[key] as Record<string, unknown>;
    return String(l[state] ?? l.belum);
  };
  return (
    <section className={cx(card, "p-3 sm:p-[11px]")}>
      <div className="mb-2 flex items-baseline justify-between px-[6px] pt-1.5">
        <h2 className="text-sm font-semibold text-kh-ink">{k.kh.langkahmu}</h2>
        <span className="text-[11px] text-kh-muted">
          {selesai}/{steps.length}
        </span>
      </div>
      <ol>
        {steps.map((s) => (
          <li
            key={s.key}
            aria-current={s.state === "berjalan" ? "step" : undefined}
            className={cx(
              "flex min-h-[30px] items-center gap-2 rounded-lg px-[6px] py-1",
              s.state === "berjalan" && "bg-kh-amber-soft",
            )}
          >
            {s.state === "selesai" ? (
              <IconCheckCircle size={16} className="shrink-0 text-kh-amber-line" strokeWidth={1.8} />
            ) : s.state === "berjalan" ? (
              <IconCircleDot size={16} className="shrink-0 text-kh-amber-ink" strokeWidth={1.8} />
            ) : (
              <IconCircle size={16} className="shrink-0 text-[#d4d4d4]" strokeWidth={1.6} />
            )}
            <span
              className={cx(
                "min-w-0 flex-1 text-xs",
                s.state === "berjalan"
                  ? "font-semibold text-kh-ink"
                  : s.state === "belum"
                    ? "text-kh-muted"
                    : "text-kh-ink",
              )}
            >
              {L[s.key].nama}
            </span>
            {s.state !== "belum" && (
              <span className="text-right text-[10px] text-kh-muted">{meta(s.key, s.state)}</span>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

function Sesi({ slug, hadir, now }: { slug: string; hadir: string[]; now: number }) {
  const list = k.kh.sesiList.map((s) => ({ ...s, lewat: new Date(s.waktu).getTime() < now }));
  const semuaLewat = list.every((s) => s.lewat);
  return (
    <>
      <p className="mt-2 border-b border-kh-line pb-3 text-xs text-[#4a4a4a]">
        {semuaLewat ? k.kh.semuaSesiLewat : `${k.kh.sesiBerikutnya}: ${list.find((s) => !s.lewat)!.judul}`}
      </p>
      <ul>
        {list.map((s) => (
          <SesiItem key={s.id} slug={slug} sesi={s} hadir={hadir.includes(s.id)} lewat={s.lewat} />
        ))}
      </ul>
    </>
  );
}

function TugasSummary({ judul }: { judul: string }) {
  return (
    <summary className="flex min-h-10 cursor-pointer list-none items-center gap-4 px-4 py-2.5 sm:px-5 [&::-webkit-details-marker]:hidden">
      <span className="min-w-0 flex-1 text-[13px] font-semibold text-kh-ink">{judul}</span>
      <IconChevron size={14} className="text-kh-muted transition group-open/t:rotate-180" strokeWidth={1.8} />
    </summary>
  );
}
