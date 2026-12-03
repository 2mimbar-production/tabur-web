import Link from "next/link";
import { and, asc, count, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { classes, jobs, products, seminars, tickets, users } from "@/db/schema";
import { requireCapability } from "@/lib/auth/session";
import { k } from "@/content/kamus";
import { rupiah } from "@/lib/format";
import { seminarStats } from "@/features/tiket/service";
import { closeSeminarAction } from "@/features/tiket/actions";
import { activeMentors, pendingMandiriWorks } from "@/features/kebun/service";
import { assignWorkAction } from "@/features/kebun/actions";
import { tanggal } from "@/lib/format";
import { pendingEnrollments } from "@/features/kelas/service";
import { manualOpenAction, retryJobsAction } from "@/features/kelas/actions";
import { openReports } from "@/features/chat/service";
import { moderateAction, updateClassAction, updateProductAction, updateSeminarAction } from "@/features/host/actions";
import { ActionForm } from "@/components/action-form";
import { Button, Card, Chip, Empty, Field, Input, Notice, PageTitle, Select, Textarea, cx } from "@/components/ui";
import { CheckinForm } from "./checkin-form";
import { ConfirmButton } from "@/components/confirm-button";

export const metadata = { title: k.host.judul };

type Tab = keyof typeof k.host.tab;
const TABS = Object.keys(k.host.tab) as Tab[];

const toLocal = (d: Date | null) => (d ? new Date(d.getTime() + 7 * 3600_000).toISOString().slice(0, 16) : "");

export default async function HostDashboard({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; info?: string }>;
}) {
  await requireCapability("dashboard.host", "/host");
  const sp = await searchParams;
  const tab: Tab = TABS.includes(sp.tab as Tab) ? (sp.tab as Tab) : "checkin";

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
      {tab === "checkin" && <CheckinTab />}
      {tab === "pertanyaan" && <PertanyaanTab />}
      {tab === "karya" && <KaryaTab />}
      {tab === "konten" && <KontenTab />}
      {tab === "akses" && <AksesTab />}
      {tab === "moderasi" && <ModerasiTab />}
    </div>
  );
}

async function CheckinTab() {
  const list = await db.select().from(seminars).orderBy(asc(seminars.createdAt));
  const stats = await seminarStats(list.map((s) => s.id));
  const needs = await db
    .select({ code: tickets.code, status: tickets.status, name: users.name, answers: tickets.answers })
    .from(tickets)
    .innerJoin(users, eq(users.id, tickets.userId))
    .where(sql`coalesce(${tickets.answers}->>'kebutuhan_khusus', '') <> ''`)
    .orderBy(asc(users.name));
  return (
    <div className="space-y-4">
      <Card>
        <h2 className="font-bold">{k.host.checkin.judul}</h2>
        <p className="mb-3 text-sm text-ink-soft">{k.host.checkin.lede}</p>
        <CheckinForm />
      </Card>
      {list.map((s) => {
        const st = stats[s.id] ?? { aktif: 0, hadir: 0, hangus: 0, total: 0 };
        return (
          <Card key={s.id} className="flex flex-wrap items-center gap-3">
            <div className="flex-1">
              <b>{s.title}</b> <Chip>{s.status}</Chip>
              <p className="text-sm text-ink-soft">{k.host.checkin.statistik(st.aktif, st.hadir, st.hangus)}</p>
            </div>
            {s.status !== "selesai" && (
              <form action={closeSeminarAction}>
                <input type="hidden" name="seminarId" value={s.id} />
                <ConfirmButton message={k.host.checkin.tutupKonfirmasi}>{k.host.checkin.tutupSeminar}</ConfirmButton>
              </form>
            )}
          </Card>
        );
      })}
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
    </div>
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

async function KontenTab() {
  const [ss, cs, ps] = await Promise.all([
    db.select().from(seminars).orderBy(asc(seminars.createdAt)),
    db.select().from(classes).orderBy(asc(classes.cycleNo)),
    db.select().from(products).orderBy(asc(products.createdAt)),
  ]);
  const c = k.host.konten;
  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <h2 className="font-display text-xl font-black">{k.nav.seminar}</h2>
        {ss.map((s) => (
          <Card key={s.id}>
            <ActionForm action={updateSeminarAction} className="grid gap-3 sm:grid-cols-2" okText={k.app.berhasil}>
              <input type="hidden" name="id" value={s.id} />
              <Field label={c.judul}>
                <Input name="title" defaultValue={s.title} required />
              </Field>
              <Field label={c.status}>
                <Select name="status" defaultValue={s.status}>
                  {["draf", "buka", "tutup", "selesai"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </Select>
              </Field>
              <Field label={c.tanggal}>
                <Input name="startsAt" type="datetime-local" defaultValue={toLocal(s.startsAt)} />
              </Field>
              <Field label={c.tempat}>
                <Input name="venue" defaultValue={s.venue ?? ""} />
              </Field>
              <Field label={c.kuota}>
                <Input name="capacity" type="number" min={1} defaultValue={s.capacity} />
              </Field>
              <div className="sm:col-span-2">
                <Field label={c.isian}>
                  <Textarea
                    name="ticketFields"
                    defaultValue={JSON.stringify(s.ticketFields, null, 2)}
                    className="min-h-40 font-mono text-xs"
                  />
                </Field>
              </div>
              <div>
                <Button>{c.simpan}</Button>
              </div>
            </ActionForm>
          </Card>
        ))}
      </section>
      <section className="space-y-3">
        <h2 className="font-display text-xl font-black">{k.nav.kelas}</h2>
        {cs.map((x) => (
          <Card key={x.id}>
            <ActionForm action={updateClassAction} className="grid gap-3 sm:grid-cols-2" okText={k.app.berhasil}>
              <input type="hidden" name="id" value={x.id} />
              <Field label={c.judul}>
                <Input name="title" defaultValue={x.title} required />
              </Field>
              <Field label={c.status}>
                <Select name="status" defaultValue={x.status}>
                  {["draf", "buka", "berjalan", "selesai"].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </Select>
              </Field>
              <Field label={c.harga} hint={x.price !== null ? rupiah(x.price) : k.app.hargaMenyusul}>
                <Input name="price" type="number" min={0} defaultValue={x.price ?? ""} />
              </Field>
              <Field label={c.tanggal}>
                <Input name="startsAt" type="datetime-local" defaultValue={toLocal(x.startsAt)} />
              </Field>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name="priceIsExample"
                  defaultChecked={x.priceIsExample}
                  className="size-5 accent-green-700"
                />{" "}
                {k.kelas.hargaContoh}
              </label>
              <div>
                <Button>{c.simpan}</Button>
              </div>
            </ActionForm>
          </Card>
        ))}
      </section>
      <section className="space-y-3">
        <h2 className="font-display text-xl font-black">{k.nav.toko}</h2>
        {ps.map((p) => (
          <Card key={p.id}>
            <ActionForm
              action={updateProductAction}
              className="grid items-end gap-3 sm:grid-cols-4"
              okText={k.app.berhasil}
            >
              <input type="hidden" name="id" value={p.id} />
              <Field label={c.judul}>
                <Input name="name" defaultValue={p.name} required />
              </Field>
              <Field label={c.harga}>
                <Input name="price" type="number" min={0} defaultValue={p.price ?? ""} />
              </Field>
              <Field label={c.status}>
                <Select name="status" defaultValue={p.status}>
                  {["draf", "preorder", "habis"].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </Select>
              </Field>
              <div>
                <Button>{c.simpan}</Button>
              </div>
            </ActionForm>
          </Card>
        ))}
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
