import Link from "@/components/link";
import { and, asc, count, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { jobs, products, seminars, tickets, users } from "@/db/schema";
import { requireCapability } from "@/lib/auth/session";
import { k } from "@/content/kamus";
import { rupiah } from "@/lib/format";
import { seminarStats } from "@/features/tiket/service";
import { listStaff, searchAccounts, seminarQuestions } from "@/features/panitia/service";
import { addStaffAction, removeStaffAction } from "@/features/panitia/actions";
import { formatMilestones, hostPrograms, unmatchedTransactions } from "@/features/amal/service";
import { saveProgramAction } from "@/features/amal/actions";
import type { AmalProgram } from "@/db/schema";
import { closeSeminarAction } from "@/features/tiket/actions";
import { activeMentors, pendingMandiriWorks } from "@/features/kebun/service";
import { assignWorkAction } from "@/features/kebun/actions";
import { tanggal } from "@/lib/format";
import { pendingEnrollments } from "@/features/kelas/service";
import { manualOpenAction, retryJobsAction } from "@/features/kelas/actions";
import { openReports } from "@/features/chat/service";
import { moderateAction, updateProductAction } from "@/features/host/actions";
import { daftarKelas, daftarSeminar } from "@/features/host/acara";
import { jumlahBelumBerkelompok, kelasKelompok } from "@/features/host/kelompok";
import { hariFase, namaFase } from "@/features/kelas/fase";
import { hargaSiap } from "@/features/kelas/service";
import { Tabel } from "@/components/tabel";
import { FormBaris } from "./acara/form-baris";
import { ActionForm } from "@/components/action-form";
import {
  Button,
  ButtonLink,
  Card,
  Chip,
  Contoh,
  Empty,
  Field,
  Input,
  Notice,
  PageTitle,
  Select,
  Textarea,
  cx,
} from "@/components/ui";
import { KehadiranLangsung } from "./kehadiran-langsung";
import { ConfirmButton } from "@/components/confirm-button";

export const metadata = { title: k.host.judul };

type Tab = keyof typeof k.host.tab;
const TABS = Object.keys(k.host.tab) as Tab[];

export default async function HostDashboard({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; info?: string; seminar?: string; q?: string }>;
}) {
  await requireCapability("dashboard.host", "/host");
  const sp = await searchParams;
  // Tab lama "checkin" dipindah ke laman panitia; tautan lama diarahkan ke Kehadiran.
  const rawTab = sp.tab === "checkin" ? "kehadiran" : sp.tab === "konten" ? "acara" : sp.tab;
  const tab: Tab = TABS.includes(rawTab as Tab) ? (rawTab as Tab) : "kehadiran";

  return (
    <div className="space-y-5">
      <PageTitle title={k.host.judul} />
      <nav className="-mx-4 overflow-x-auto px-4" aria-label={k.host.judul}>
        <ul className="flex gap-2">
          {TABS.map((t) => (
            <li key={t}>
              <Link
                href={`/host?tab=${t}`}
                aria-current={t === tab ? "page" : undefined}
                className={cx(
                  "block rounded-full px-4 py-2 text-sm font-semibold whitespace-nowrap",
                  t === tab ? "bg-green-700 text-white" : "border border-line bg-white",
                )}
              >
                {k.host.tab[t]}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {sp.info && <Notice tone="mint">{sp.info}</Notice>}
      {tab !== "kelompok" && <PeringatanKelompok />}
      {tab === "kehadiran" && <KehadiranTab slug={sp.seminar} />}
      {tab === "panitia" && <PanitiaTab slug={sp.seminar} q={sp.q} />}
      {tab === "pertanyaan" && <PertanyaanTab />}
      {tab === "karya" && <KaryaTab />}
      {tab === "acara" && <AcaraTab />}
      {tab === "kelompok" && <KelompokTab />}
      {tab === "amal" && <AmalTab />}
      {tab === "akses" && <AksesTab />}
      {tab === "moderasi" && <ModerasiTab />}
    </div>
  );
}

/** Pilihan seminar untuk tab Kehadiran dan Panitia (default: seminar pertama yang belum ditutup). */
async function pickSeminar(slug?: string) {
  const list = await db.select().from(seminars).orderBy(asc(seminars.createdAt));
  const current = list.find((s) => s.slug === slug) ?? list.find((s) => s.status !== "selesai") ?? list[0] ?? null;
  return { list, current };
}

function SeminarPicker({
  tab,
  list,
  current,
}: {
  tab: Tab;
  list: { slug: string; title: string; status: string }[];
  current: { slug: string };
}) {
  if (list.length < 2) return null;
  return (
    <nav aria-label={k.host.pilihSeminar} className="flex flex-wrap gap-2">
      {list.map((s) => (
        <Link
          key={s.slug}
          href={`/host?tab=${tab}&seminar=${s.slug}`}
          aria-current={s.slug === current.slug ? "true" : undefined}
          className={cx(
            "rounded-full px-3 py-1.5 text-sm font-semibold",
            s.slug === current.slug ? "bg-mint text-green-700" : "border border-line bg-white",
          )}
        >
          {s.title} <span className="text-xs text-ink-soft">({s.status})</span>
        </Link>
      ))}
    </nav>
  );
}

/** Kehadiran per seminar: daftar hadir realtime, kebutuhan khusus, pertanyaan untuk Ustadz Budi (SPEC §6.1a). */
async function KehadiranTab({ slug }: { slug?: string }) {
  const { list, current: s } = await pickSeminar(slug);
  if (!s) return <Empty>{k.host.tanpaSeminar}</Empty>;
  const stats = await seminarStats([s.id]);
  const st = stats[s.id] ?? { aktif: 0, hadir: 0, hangus: 0, total: 0 };
  const needs = await db
    .select({ code: tickets.code, status: tickets.status, name: users.name, answers: tickets.answers })
    .from(tickets)
    .innerJoin(users, eq(users.id, tickets.userId))
    .where(and(eq(tickets.seminarId, s.id), sql`coalesce(${tickets.answers}->>'kebutuhan_khusus', '') <> ''`))
    .orderBy(asc(users.name));
  const questions = await seminarQuestions(s.id);
  return (
    <div className="space-y-4">
      <SeminarPicker tab="kehadiran" list={list} current={s} />
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex-1">
            <h2 className="font-bold">
              {s.title} <Chip>{s.status}</Chip>
            </h2>
            <p className="text-sm text-ink-soft">{k.host.checkin.statistik(st.aktif, st.hadir, st.hangus)}</p>
          </div>
          <ButtonLink href={`/panitia/${s.slug}`}>{k.host.bukaLamanPanitia}</ButtonLink>
          {s.status !== "selesai" && (
            <form action={closeSeminarAction}>
              <input type="hidden" name="seminarId" value={s.id} />
              <input type="hidden" name="slug" value={s.slug} />
              <ConfirmButton message={k.host.checkin.tutupKonfirmasi}>{k.host.checkin.tutupSeminar}</ConfirmButton>
            </form>
          )}
        </div>
        <p className="text-sm text-ink-soft">{k.host.kehadiran.lede}</p>
      </Card>
      <Card>
        <h2 className="mb-3 font-bold">{k.host.kehadiran.daftarHadir}</h2>
        <KehadiranLangsung slug={s.slug} />
      </Card>
      <Card>
        <h2 className="font-bold">{k.host.kebutuhan.judul}</h2>
        <p className="mb-3 text-sm text-ink-soft">{k.host.kebutuhan.lede}</p>
        {needs.length === 0 ? (
          <p className="text-sm text-ink-soft">{k.host.kebutuhan.kosong}</p>
        ) : (
          <ul className="divide-y divide-line text-sm">
            {needs.map((n) => (
              <li key={n.code} className="flex flex-wrap justify-between gap-2 py-2">
                <span>
                  <b>{n.name}</b> <span className="font-mono text-xs text-ink-soft">{n.code}</span>
                </span>
                <span>
                  {String(n.answers.kebutuhan_khusus)}
                  {n.answers.kebutuhan_khusus_lainnya ? ` (${String(n.answers.kebutuhan_khusus_lainnya)})` : ""}
                  <Chip className="ml-2">{k.tiket.status[n.status]}</Chip>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card>
        <h2 className="font-bold">{k.host.kehadiran.pertanyaanJudul}</h2>
        <p className="mb-3 text-sm text-ink-soft">{k.host.pertanyaan.lede}</p>
        {questions.length === 0 ? (
          <p className="text-sm text-ink-soft">{k.host.pertanyaan.kosong}</p>
        ) : (
          <ol className="list-decimal space-y-2 pl-6">
            {questions.map((r, i) => (
              <li key={i}>
                <p className="whitespace-pre-wrap">{r.q}</p>
                <p className="text-xs text-ink-soft">{r.name}</p>
              </li>
            ))}
          </ol>
        )}
      </Card>
    </div>
  );
}

/** Panitia per seminar: tambah (cari akun nama/email) dan cabut (SPEC §6.1a). */
async function PanitiaTab({ slug, q }: { slug?: string; q?: string }) {
  const { list, current: s } = await pickSeminar(slug);
  if (!s) return <Empty>{k.host.tanpaSeminar}</Empty>;
  const staff = await listStaff(s.id);
  const found = q ? await searchAccounts(q) : [];
  const staffIds = new Set(staff.map((x) => x.userId));
  return (
    <div className="space-y-4">
      <SeminarPicker tab="panitia" list={list} current={s} />
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="flex-1 font-bold">
            {s.title} <Chip>{s.status}</Chip>
          </h2>
          <ButtonLink href={`/panitia/${s.slug}`} variant="secondary">
            {k.host.bukaLamanPanitia}
          </ButtonLink>
        </div>
        <p className="text-sm text-ink-soft">
          {s.status === "selesai" ? k.host.panitia.seminarSelesai : k.host.panitia.lede}
        </p>
      </Card>
      <Card>
        <h2 className="mb-3 font-bold">{k.host.panitia.daftar}</h2>
        {staff.length === 0 ? (
          <p className="text-sm text-ink-soft">{k.host.panitia.kosong}</p>
        ) : (
          <ul className="divide-y divide-line">
            {staff.map((p) => (
              <li key={p.userId} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <span>
                  <b>{p.name}</b> <span className="text-ink-soft">{p.email}</span>
                </span>
                <form action={removeStaffAction}>
                  <input type="hidden" name="seminarId" value={s.id} />
                  <input type="hidden" name="userId" value={p.userId} />
                  <input type="hidden" name="slug" value={s.slug} />
                  <ConfirmButton message={k.host.panitia.cabutKonfirmasi}>{k.host.panitia.cabut}</ConfirmButton>
                </form>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card className="space-y-3">
        <form action="/host" className="flex flex-col gap-2 sm:flex-row">
          <input type="hidden" name="tab" value="panitia" />
          <input type="hidden" name="seminar" value={s.slug} />
          <label htmlFor="cari-akun" className="sr-only">
            {k.host.panitia.cari}
          </label>
          <Input id="cari-akun" name="q" defaultValue={q ?? ""} placeholder={k.host.panitia.cari} autoComplete="off" />
          <Button>{k.host.panitia.cariTombol}</Button>
        </form>
        {q && found.length === 0 && <p className="text-sm text-ink-soft">{k.host.panitia.tidakAda}</p>}
        {found.length > 0 && (
          <ul className="divide-y divide-line">
            {found.map((u) => (
              <li key={u.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <span>
                  <b>{u.name}</b> <span className="text-ink-soft">{u.email}</span>
                </span>
                {staffIds.has(u.id) ? (
                  <Chip>{k.host.panitia.sudah}</Chip>
                ) : (
                  <form action={addStaffAction}>
                    <input type="hidden" name="seminarId" value={s.id} />
                    <input type="hidden" name="userId" value={u.id} />
                    <input type="hidden" name="slug" value={s.slug} />
                    <Button variant="secondary">{k.host.panitia.tambah}</Button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

/** Program wakaf Amal Club: data program + link & ID fundraiser Tarahum (SPEC §7.4). */
async function AmalTab() {
  const [programs, unmatched] = await Promise.all([hostPrograms(), unmatchedTransactions()]);
  const t = k.amal.host;
  return (
    <div className="space-y-4">
      <p className="text-sm text-ink-soft">{t.lede}</p>
      {programs.map((p) => (
        <Card key={p.id} className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="flex-1 font-bold">{p.title}</h2>
            <Chip tone={p.status === "tampil" ? "mint" : p.status === "draf" ? "warn" : "dark"}>
              {t.statusNama[p.status]}
            </Chip>
            {p.status !== "draf" && (
              <Link href={`/amal-club/${p.slug}`} className="text-sm font-semibold text-green-700 hover:underline">
                {t.lihat}
              </Link>
            )}
          </div>
          <p className="text-sm text-ink-soft">
            {rupiah(p.collected)} / {rupiah(p.target)} · {k.amal.donatur(p.donorCount)}
          </p>
          <ProgramForm program={p} />
        </Card>
      ))}
      <Card className="space-y-3">
        <h2 className="font-bold">{t.baru}</h2>
        <ProgramForm />
      </Card>
      {unmatched.length > 0 && (
        <Card className="space-y-2">
          <h2 className="font-bold">{t.belumTerdaftar}</h2>
          <p className="text-sm text-ink-soft">{t.belumTerdaftarLede}</p>
          <ul className="divide-y divide-line text-sm">
            {unmatched.map((u) => (
              <li key={u.fundraiserId} className="flex flex-wrap justify-between gap-2 py-2">
                <span className="font-mono">{u.fundraiserId}</span>
                <span>{t.transaksi(u.n, rupiah(u.total))}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

function ProgramForm({ program: p }: { program?: AmalProgram }) {
  const t = k.amal.host;
  const id = p?.id ?? "baru";
  return (
    <ActionForm action={saveProgramAction} okText={t.tersimpan} className="grid gap-3 sm:grid-cols-2">
      {p && <input type="hidden" name="id" value={p.id} />}
      <Field label={t.nama} htmlFor={`am-title-${id}`} className="sm:col-span-2">
        <Input id={`am-title-${id}`} name="title" defaultValue={p?.title ?? ""} required minLength={3} />
      </Field>
      <Field label={t.deskripsi} htmlFor={`am-desc-${id}`} className="sm:col-span-2">
        <Textarea id={`am-desc-${id}`} name="description" rows={3} defaultValue={p?.description ?? ""} />
      </Field>
      <Field label={t.target} htmlFor={`am-target-${id}`}>
        <Input
          id={`am-target-${id}`}
          name="target"
          type="number"
          inputMode="numeric"
          min={100000}
          step={1000}
          defaultValue={p?.target ?? ""}
          required
        />
      </Field>
      <Field label={t.status} htmlFor={`am-status-${id}`}>
        <Select id={`am-status-${id}`} name="status" defaultValue={p?.status ?? "draf"}>
          {(["draf", "tampil", "selesai"] as const).map((s) => (
            <option key={s} value={s}>
              {t.statusNama[s]}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={t.link} htmlFor={`am-url-${id}`} hint={t.linkHint} className="sm:col-span-2">
        <Input id={`am-url-${id}`} name="fundraiserUrl" defaultValue={p?.fundraiserUrl ?? ""} required />
      </Field>
      <Field label={t.fundraiserId} htmlFor={`am-fid-${id}`} hint={t.fundraiserIdHint}>
        <Input
          id={`am-fid-${id}`}
          name="tarahumFundraiserId"
          defaultValue={p?.tarahumFundraiserId ?? ""}
          className="font-mono"
          required
        />
      </Field>
      <Field label={t.urutan} htmlFor={`am-sort-${id}`}>
        <Input id={`am-sort-${id}`} name="sortOrder" type="number" defaultValue={p?.sortOrder ?? 0} />
      </Field>
      <Field label={t.milestones} htmlFor={`am-ms-${id}`} className="sm:col-span-2">
        <Textarea
          id={`am-ms-${id}`}
          name="milestones"
          rows={4}
          defaultValue={p ? formatMilestones(p.milestones) : ""}
          className="font-mono text-sm"
        />
      </Field>
      <div className="sm:col-span-2">
        <Button>{t.simpan}</Button>
      </div>
    </ActionForm>
  );
}

/** Pertanyaan peserta untuk Ustadz Budi (isian tiket) — untuk sesi dialektika. */
async function PertanyaanTab() {
  const rows = await db
    .select({
      q: sql<string>`${tickets.answers}->>'pertanyaan'`,
      name: users.name,
      seminar: seminars.title,
      at: tickets.createdAt,
    })
    .from(tickets)
    .innerJoin(users, eq(users.id, tickets.userId))
    .innerJoin(seminars, eq(seminars.id, tickets.seminarId))
    .where(sql`coalesce(${tickets.answers}->>'pertanyaan', '') <> ''`)
    .orderBy(asc(tickets.createdAt));
  return (
    <div className="space-y-3">
      <p className="text-sm text-ink-soft">{k.host.pertanyaan.lede}</p>
      {rows.length === 0 ? (
        <Empty>{k.host.pertanyaan.kosong}</Empty>
      ) : (
        <ol className="list-decimal space-y-2 pl-6">
          {rows.map((r, i) => (
            <li key={i} className="rounded-2xl border border-line bg-white p-3">
              <p className="whitespace-pre-wrap">{r.q}</p>
              <p className="mt-1 text-xs text-ink-soft">
                {r.name} · {r.seminar}
              </p>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/** Karya mandiri yang belum diperiksa: host bisa memindahkannya ke mentor tertentu (SPEC §6.4 butir 7). */
async function KaryaTab() {
  const [rows, mentors] = await Promise.all([pendingMandiriWorks(), activeMentors()]);
  return (
    <div className="space-y-3">
      <p className="text-sm text-ink-soft">{k.host.karyaMandiri.lede}</p>
      {rows.length === 0 ? (
        <Empty>{k.host.karyaMandiri.kosong}</Empty>
      ) : (
        <ul className="space-y-2">
          {rows.map((r) => (
            <li key={r.w.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-white p-3">
              <div className="min-w-0 flex-1">
                <Link href={`/karya/${r.w.id}`} className="font-semibold hover:underline">
                  {r.w.title}
                </Link>
                <p className="text-xs text-ink-soft">
                  {k.karya.oleh(r.author)} · {r.jenis ?? "–"} · {tanggal(r.w.submittedAt)}
                </p>
                <Chip tone={r.w.inSharedQueue ? "warn" : "mint"} className="mt-1">
                  {r.w.inSharedQueue ? k.host.karyaMandiri.antreanBersama : (r.mentorName ?? "–")}
                </Chip>
              </div>
              <ActionForm
                action={assignWorkAction}
                className="flex items-center gap-2"
                okText={k.host.karyaMandiri.dipindah}
              >
                <input type="hidden" name="workId" value={r.w.id} />
                <Select
                  name="mentorId"
                  aria-label={k.host.karyaMandiri.ke}
                  defaultValue={r.w.inSharedQueue ? "bersama" : (r.w.assignedMentorId ?? "bersama")}
                  className="w-44 py-1.5 text-sm"
                >
                  <option value="bersama">{k.host.karyaMandiri.antreanBersama}</option>
                  {mentors.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </Select>
                <Button variant="secondary" className="min-h-9 px-3">
                  {k.host.karyaMandiri.pindahkan}
                </Button>
              </ActionForm>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Peringatan di semua tab: petani yang belum berkelompok belum punya mentor (evaluasi C3). */
async function PeringatanKelompok() {
  const n = await jumlahBelumBerkelompok();
  if (n === 0) return null;
  return (
    <Notice>
      {k.host.kelompok.perluDiatur(n)}{" "}
      <Link href="/host?tab=kelompok" className="font-semibold underline">
        {k.host.kelompok.atur}
      </Link>
    </Notice>
  );
}

async function KelompokTab() {
  const rows = await kelasKelompok();
  const g = k.host.kelompok;
  return (
    <div className="space-y-4">
      <p className="text-sm text-ink-soft">{g.lede}</p>
      <Tabel label={k.host.tab.kelompok} kolom={g.kolomKelas} kosong={rows.length === 0 ? g.kosongKelas : undefined}>
        {rows.map((c) => (
          <tr key={c.id}>
            <td>
              <Link href={`/host/kelas/${c.id}`} className="font-semibold text-green-700 hover:underline">
                {c.title}
              </Link>
            </td>
            <td className="tabular-nums">{c.cycleNo}</td>
            <td className="whitespace-nowrap">
              <Chip tone={c.phase === "panen" ? "abu" : c.phase === "persiapan" ? "warn" : "mint"}>
                {namaFase(c.phase)}
              </Chip>
              {c.phase !== "panen" && c.phase !== "persiapan" && (
                <span className="ml-2 text-xs text-ink-soft">
                  {k.fase.hariKe(hariFase(c).hari, hariFase(c).target)}
                </span>
              )}
            </td>
            <td className="tabular-nums">{c.peserta}</td>
            <td className="tabular-nums">{c.kelompok}</td>
            <td className={cx("tabular-nums", c.belum > 0 && "font-semibold text-danger")}>{c.belum}</td>
            <td>
              <span className="flex gap-3 text-sm font-semibold whitespace-nowrap text-green-700">
                <Link href={`/host/kelas/${c.id}`}>{g.aturFase}</Link>
                <Link href={`/host/kelompok/${c.id}`}>{g.atur}</Link>
              </span>
            </td>
          </tr>
        ))}
      </Tabel>
    </div>
  );
}

async function AcaraTab() {
  const [ss, cs, ps] = await Promise.all([
    daftarSeminar(),
    daftarKelas(),
    db.select().from(products).orderBy(asc(products.createdAt)),
  ]);
  const a = k.host.acara;
  const c = k.host.konten;
  return (
    <div className="space-y-6">
      <p className="text-sm text-ink-soft">{a.lede}</p>
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-xl font-black">{a.seminar}</h2>
          <ButtonLink href="/host/acara/seminar/baru">+ {a.buatSeminar}</ButtonLink>
        </div>
        <Tabel label={a.seminar} kolom={a.kolomSeminar} kosong={ss.length === 0 ? a.kosongSeminar : undefined}>
          {ss.map((s) => (
            <tr key={s.id}>
              <td>
                <Link href={`/host/acara/seminar/${s.id}`} className="font-semibold text-green-700 hover:underline">
                  {s.title}
                </Link>
              </td>
              <td>
                <Chip tone={s.status === "buka" ? "mint" : s.status === "draf" ? "warn" : "abu"}>
                  {a.statusSeminar[s.status]}
                </Chip>
              </td>
              <td className="whitespace-nowrap">{s.startsAt ? tanggal(s.startsAt, true) : k.app.tanggalMenyusul}</td>
              <td className="max-w-[14rem] whitespace-normal">{s.venue ?? k.app.lokasiMenyusul}</td>
              <td className="whitespace-nowrap tabular-nums">
                {s.st.total} / {s.capacity}
              </td>
              <td className="tabular-nums">{s.st.hadir}</td>
              <td className="whitespace-nowrap">
                <span className="flex gap-3 text-sm font-semibold text-green-700">
                  <Link href={`/host/acara/seminar/${s.id}`}>{a.ubah}</Link>
                  <Link href={`/host/acara/seminar/${s.id}/peserta`}>{a.peserta}</Link>
                  <Link href={`/seminar/${s.slug}`}>{a.lihatLaman}</Link>
                </span>
              </td>
            </tr>
          ))}
        </Tabel>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-xl font-black">{a.kelas}</h2>
          <ButtonLink href="/host/acara/kelas/baru">+ {a.buatKelas}</ButtonLink>
        </div>
        <Tabel label={a.kelas} kolom={a.kolomKelas} kosong={cs.length === 0 ? a.kosongKelas : undefined}>
          {cs.map((x) => (
            <tr key={x.id}>
              <td>
                <Link href={`/host/acara/kelas/${x.id}`} className="font-semibold text-green-700 hover:underline">
                  {x.title}
                </Link>
              </td>
              <td className="tabular-nums">{x.cycleNo}</td>
              <td>
                <Chip
                  tone={x.status === "buka" || x.status === "berjalan" ? "mint" : x.status === "draf" ? "warn" : "abu"}
                >
                  {a.statusKelas[x.status]}
                </Chip>
              </td>
              <td className="whitespace-nowrap">
                {hargaSiap(x.price) ? rupiah(x.price) : k.kelas.hargaMenyusul}
                <Contoh show={x.priceIsExample && hargaSiap(x.price)} />
              </td>
              <td className="tabular-nums">
                {x.terbuka}
                {x.menunggu > 0 && <span className="text-ink-soft"> +{x.menunggu}</span>}
              </td>
              <td className="tabular-nums">{x.kelompok}</td>
              <td className="whitespace-nowrap">
                <span className="flex gap-3 text-sm font-semibold text-green-700">
                  <Link href={`/host/acara/kelas/${x.id}`}>{a.ubah}</Link>
                  <Link href={`/host/acara/kelas/${x.id}/peserta`}>{a.peserta}</Link>
                  <Link href={`/kelas/${x.slug}`}>{a.lihatLaman}</Link>
                </span>
              </td>
            </tr>
          ))}
        </Tabel>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-black">{a.produk}</h2>
        <Tabel label={a.produk} kolom={a.kolomProduk}>
          {ps.map((p) => {
            const f = `produk-${p.id}`;
            return (
              <tr key={p.id}>
                <td>
                  <input type="hidden" name="id" value={p.id} form={f} />
                  <Input
                    name="name"
                    defaultValue={p.name}
                    required
                    form={f}
                    aria-label={`${c.judul} ${p.name}`}
                    className="min-w-40 px-3 py-2"
                  />
                </td>
                <td>
                  <Input
                    name="price"
                    type="number"
                    min={0}
                    defaultValue={p.price ?? ""}
                    form={f}
                    aria-label={`${c.harga} ${p.name}`}
                    className="w-36 px-3 py-2"
                  />
                </td>
                <td>
                  <Select
                    name="status"
                    defaultValue={p.status}
                    form={f}
                    aria-label={`${c.status} ${p.name}`}
                    className="w-36 px-3 py-2"
                  >
                    {["draf", "preorder", "habis"].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </Select>
                </td>
                <td>
                  <FormBaris id={f} action={updateProductAction} />
                </td>
              </tr>
            );
          })}
        </Tabel>
      </section>
    </div>
  );
}

async function AksesTab() {
  const pending = await pendingEnrollments();
  const [q] = await db
    .select({ n: count() })
    .from(jobs)
    .where(and(isNull(jobs.doneAt), isNull(jobs.failedAt)));
  return (
    <div className="space-y-3">
      <p className="text-sm text-ink-soft">{k.host.akses.lede}</p>
      <div className="flex flex-wrap items-center gap-3">
        <Chip tone="warn">{k.host.akses.antrean(q?.n ?? 0)}</Chip>
        <form action={retryJobsAction}>
          <Button variant="secondary" className="min-h-9">
            {k.host.akses.cobaUlang}
          </Button>
        </form>
      </div>
      {pending.length === 0 ? (
        <Empty>{k.host.akses.kosong}</Empty>
      ) : (
        <ul className="space-y-2">
          {pending.map(({ e, c, u }) => (
            <li key={e.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-white p-3">
              <div className="flex-1">
                <b>{u.name}</b>
                <p className="text-xs text-ink-soft">
                  {c.title} · {e.orderId}
                </p>
              </div>
              <form action={manualOpenAction}>
                <input type="hidden" name="enrollmentId" value={e.id} />
                <Button className="min-h-9">{k.host.akses.buka}</Button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

async function ModerasiTab() {
  const reports = await openReports();
  return (
    <div className="space-y-3">
      <p className="text-sm text-ink-soft">{k.host.moderasi.lede}</p>
      {reports.length === 0 ? (
        <Empty>{k.host.moderasi.kosong}</Empty>
      ) : (
        <ul className="space-y-2">
          {reports.map((r) => (
            <li key={r.r.id} className="rounded-2xl border border-line bg-white p-3 text-sm">
              <p>
                <b>{r.author}</b> · #{r.channel}
              </p>
              <p className="my-1 rounded-xl bg-cream p-2">{r.m.deletedAt ? k.chat.dihapus : r.m.body}</p>
              {r.r.reason && (
                <p className="text-xs text-ink-soft">
                  {k.host.moderasi.dilaporkan}: {r.r.reason}
                </p>
              )}
              <form action={moderateAction} className="mt-2 flex gap-2">
                <input type="hidden" name="reportId" value={r.r.id} />
                <input type="hidden" name="messageId" value={r.m.id} />
                <Button name="op" value="delete" variant="danger" className="min-h-9">
                  {k.host.moderasi.hapus}
                </Button>
                <Button name="op" value="dismiss" variant="secondary" className="min-h-9">
                  {k.host.moderasi.abaikan}
                </Button>
              </form>
            </li>
          ))}
        </ul>
      )}
      <Link href="/chat" className="text-sm font-semibold text-green-700 underline">
        {k.chat.judul} →
      </Link>
    </div>
  );
}
