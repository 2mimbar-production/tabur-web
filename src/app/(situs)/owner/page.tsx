import Link from "@/components/link";
import { requireCapability } from "@/lib/auth/session";
import { env } from "@/lib/env";
import { k, peran } from "@/content/kamus";
import { rupiah } from "@/lib/format";
import { KPI_TARGET, ownerKpi, recentEvents } from "@/features/owner/kpi";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { classes, seminars } from "@/db/schema";
import { getSetting, listUsers } from "@/features/owner/admin";
import { majukanWaktuAction, setRoleAction, toggleKhFailAction } from "@/features/owner/actions";
import { JAM_DEMO_MAKS_HARI, jamDemoTotal } from "@/features/demo/jam";
import { resetDemoData } from "@/features/akun/actions";
import { KH_MOCK_FAIL_SETTING } from "@/integrations/kursi-hikmah/mock";
import { ROLES } from "@/lib/auth/permissions";
import { ActionForm } from "@/components/action-form";
import { Button, Card, Chip, Contoh, Field, Input, PageTitle, Progress, Select, Stat, cx } from "@/components/ui";
import { ConfirmButton } from "@/components/confirm-button";

export const metadata = { title: k.owner.judul };

type Tab = keyof typeof k.owner.tab;
const TABS = Object.keys(k.owner.tab) as Tab[];
const pct = (x: number) => `${Math.round(x * 100)}%`;

export default async function OwnerDashboard({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requireCapability("dashboard.owner", "/owner");
  const sp = await searchParams;
  const tab: Tab = TABS.includes(sp.tab as Tab) ? (sp.tab as Tab) : "kpi";
  return (
    <div className="space-y-5">
      <PageTitle title={k.owner.judul} />
      <nav className="-mx-4 overflow-x-auto px-4" aria-label={k.owner.judul}>
        <ul className="flex gap-2">
          {TABS.map((t) => (
            <li key={t}>
              <Link
                href={`/owner?tab=${t}`}
                aria-current={t === tab ? "page" : undefined}
                className={cx(
                  "block rounded-full px-4 py-2 text-sm font-semibold whitespace-nowrap",
                  t === tab ? "bg-green-700 text-white" : "border border-line bg-white",
                )}
              >
                {k.owner.tab[t]}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {tab === "kpi" && <KpiTab />}
      {tab === "ekspor" && <EksporTab />}
      {tab === "log" && <LogTab />}
      {tab === "peran" && <PeranTab />}
      {tab === "sistem" && <SistemTab />}
    </div>
  );
}

async function KpiTab() {
  const d = await ownerKpi();
  const t = k.owner.kpi;
  return (
    <div className="space-y-5">
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label={t.tiket} value={d.tiket.dibuat} sub={`${t.target} ${KPI_TARGET.pesertaSeminar}`} />
        <Stat label={t.hadir} value={d.tiket.hadir} />
        <Stat label={t.hangus} value={d.tiket.hangus} />
        <Stat label={t.kelas} value={d.kelas.dibayar} />
        <Stat
          label={t.konversi}
          value={pct(d.kelas.konversi)}
          sub={`${t.target} ${pct(KPI_TARGET.konversiSeminarKelas)}`}
        />
        <Stat
          label={t.youtube}
          value={`${d.kelas.dariYoutube} · ${pct(d.kelas.porsiYoutube)}`}
          sub={`${t.target} ${pct(KPI_TARGET.kelasDariYoutube)}`}
        />
        <Stat
          label={t.penyelesaian}
          value={pct(d.penyelesaian.rasio)}
          sub={`${d.penyelesaian.berkarya}/${d.penyelesaian.terbuka} · ${t.target} ${pct(KPI_TARGET.penyelesaianKelas)}`}
        />
        <Stat
          label={t.kepuasan}
          value={d.kepuasan.rata ? `${d.kepuasan.rata.toFixed(1)}/5` : "–"}
          sub={`n=${d.kepuasan.n} · ${t.target} ${KPI_TARGET.kepuasanSeminar}/5`}
        />
        <Stat
          label={t.sedekah}
          value={
            <>
              {rupiah(d.sedekah.total)}
              <Contoh />
            </>
          }
          sub={`n=${d.sedekah.n}`}
        />
        <Stat
          label={t.wakaf}
          value={
            <>
              {rupiah(d.wakaf.total)}
              <Contoh />
            </>
          }
          sub={`n=${d.wakaf.n}`}
        />
      </section>
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <h2 className="mb-3 font-bold">{t.sumber}</h2>
          <ul className="space-y-2">
            {d.sumber.map((s) => (
              <li key={s.s}>
                <div className="flex justify-between text-sm">
                  <span>{s.s}</span>
                  <b>{s.n}</b>
                </div>
                <Progress value={s.n} max={d.tiket.dibuat || 1} label={s.s} />
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}

async function EksporTab() {
  const [ss, cs] = await Promise.all([
    db.select().from(seminars).orderBy(asc(seminars.createdAt)),
    db.select().from(classes).orderBy(asc(classes.cycleNo)),
  ]);
  const row = (href: string, title: string) => (
    <li
      key={href}
      className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-white p-3"
    >
      <span className="font-semibold">{title}</span>
      <a
        href={href}
        className="inline-flex min-h-9 items-center rounded-full bg-green-700 px-4 text-sm font-semibold text-white"
        download
      >
        {k.ekspor.unduh}
      </a>
    </li>
  );
  return (
    <div className="space-y-5">
      <p className="text-sm text-ink-soft">{k.ekspor.lede}</p>
      <section className="space-y-2">
        <h2 className="font-bold">{k.ekspor.perSeminar}</h2>
        <ul className="space-y-2">{ss.map((s) => row(`/api/owner/ekspor?jenis=seminar&id=${s.id}`, s.title))}</ul>
      </section>
      <section className="space-y-2">
        <h2 className="font-bold">{k.ekspor.perKelas}</h2>
        <ul className="space-y-2">{cs.map((c) => row(`/api/owner/ekspor?jenis=kelas&id=${c.id}`, c.title))}</ul>
      </section>
    </div>
  );
}

async function LogTab() {
  const rows = await recentEvents(60);
  return (
    <Card className="overflow-x-auto p-0">
      <table className="w-full text-left text-sm">
        <thead className="bg-cream text-xs text-ink-soft">
          <tr>
            {k.owner.logKolom.map((c) => (
              <th key={c} className="p-3">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ e, name }) => (
            <tr key={e.id} className="border-t border-line align-top">
              <td className="p-3 whitespace-nowrap text-xs">
                {e.occurredAt.toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}
              </td>
              <td className="p-3">
                <code className="text-xs font-bold text-green-700">{e.name}</code>
              </td>
              <td className="p-3 text-xs">{name ?? "–"}</td>
              <td className="max-w-xs truncate p-3 font-mono text-[11px] text-ink-soft" title={JSON.stringify(e.props)}>
                {JSON.stringify(e.props)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

async function PeranTab() {
  const users = await listUsers();
  return (
    <ul className="grid gap-2 md:grid-cols-2">
      {users.map((u) => (
        <li key={u.id} className="rounded-2xl border border-line bg-white p-3">
          <ActionForm action={setRoleAction} className="flex flex-wrap items-center gap-2" okText={k.app.berhasil}>
            <input type="hidden" name="userId" value={u.id} />
            <span className="flex-1">
              <b>{u.name}</b> <span className="text-xs text-ink-soft">@{u.username}</span>
            </span>
            <Select
              name="role"
              defaultValue={u.role}
              aria-label={`${k.akun.field.peran} ${u.name}`}
              className="w-36 py-1.5 text-sm"
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {peran[r]}
                </option>
              ))}
            </Select>
            <Button variant="secondary" className="min-h-9 px-3">
              {k.owner.peranSimpan}
            </Button>
          </ActionForm>
        </li>
      ))}
    </ul>
  );
}

async function SistemTab() {
  const khFail = await getSetting(KH_MOCK_FAIL_SETTING, false);
  const jamTotal = await jamDemoTotal();
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card className="space-y-3">
        <h2 className="font-bold">{k.owner.sistem.integrasi}</h2>
        <ul className="space-y-1 text-sm">
          {Object.entries(env.integration).map(([name, mode]) => (
            <li key={name} className="flex justify-between">
              <span>{name}</span>
              <Chip tone={mode === "mock" ? "warn" : "mint"}>{mode}</Chip>
            </li>
          ))}
        </ul>
      </Card>
      {env.demoMode && (
        <Card className="space-y-3">
          <h2 className="font-bold">{k.owner.sistem.khGagal}</h2>
          <p className="text-sm text-ink-soft">{k.owner.sistem.khGagalLede}</p>
          <form action={toggleKhFailAction}>
            <input type="hidden" name="value" value={khFail ? "0" : "1"} />
            <Button variant={khFail ? "danger" : "secondary"} role="switch" aria-checked={khFail}>
              {k.owner.sistem.khGagal}: {khFail ? k.app.ya : k.app.tidak}
            </Button>
          </form>
        </Card>
      )}
      {env.demoMode && (
        <Card className="space-y-3">
          <h2 className="font-bold">{k.owner.sistem.jam}</h2>
          <p className="text-sm text-ink-soft">{k.owner.sistem.jamLede}</p>
          <p className="text-sm font-semibold">{k.owner.sistem.jamTotal(jamTotal)}</p>
          <ActionForm action={majukanWaktuAction} className="flex flex-wrap items-end gap-2">
            <Field label={k.owner.sistem.jamHari} htmlFor="jam-hari" className="w-32">
              <Input
                id="jam-hari"
                name="hari"
                type="number"
                min={1}
                max={JAM_DEMO_MAKS_HARI}
                defaultValue={7}
                required
              />
            </Field>
            <Button variant="secondary">{k.owner.sistem.jamTombol}</Button>
          </ActionForm>
        </Card>
      )}
      {env.demoMode && (
        <Card className="space-y-3">
          <h2 className="font-bold">{k.demo.reset}</h2>
          <form action={resetDemoData}>
            <ConfirmButton message={k.demo.resetKonfirmasi}>{k.demo.reset}</ConfirmButton>
          </form>
        </Card>
      )}
    </div>
  );
}
