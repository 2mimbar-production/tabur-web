import Link from "@/components/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { classes, consents, seminars, tickets } from "@/db/schema";
import { requireUser } from "@/lib/auth/session";
import { dashboardLinks } from "@/lib/auth/dashboards";
import { activeAssignments } from "@/features/panitia/service";
import { env } from "@/lib/env";
import { k, peran } from "@/content/kamus";
import { tanggal } from "@/lib/format";
import { namaFase } from "@/features/kelas/fase";
import { activeEnrollmentsOf } from "@/features/kelas/service";
import { logout } from "@/features/akun/actions";
import { Button, ButtonLink, Card, Chip, Empty, PageTitle } from "@/components/ui";
import { PushToggle } from "@/components/pwa/push-toggle";

export const metadata = { title: k.akun.judul };

/** Tab Akun (SPEC §5): tiket saya, rapor, profil, pengaturan, dan satu tautan Dashboard sesuai peran. */
export default async function AkunPage() {
  const user = await requireUser("/akun");
  const [myTickets, enrollments, myConsents] = await Promise.all([
    db
      .select({ t: tickets, s: seminars })
      .from(tickets)
      .innerJoin(seminars, eq(seminars.id, tickets.seminarId))
      .where(eq(tickets.userId, user.id))
      .orderBy(desc(tickets.createdAt)),
    activeEnrollmentsOf(user.id),
    db
      .select({ c: consents, cls: classes.title })
      .from(consents)
      .leftJoin(classes, eq(classes.id, consents.contextId))
      .where(eq(consents.userId, user.id))
      .orderBy(desc(consents.givenAt)),
  ]);
  const f = k.akun.field;
  const rows: [string, string | null][] = [
    [f.nama, user.name],
    [f.email, user.email],
    [f.whatsapp, user.phone],
    [f.gender, user.gender ? k.akun.gender[user.gender] : null],
    [f.lahir, user.birthDate],
    [f.kota, user.city],
    [f.username, user.username],
    [f.peran, peran[user.role]],
  ];
  const hasDashboard = dashboardLinks(user.role, { panitia: (await activeAssignments(user.id)).length > 0 }).length > 0;

  return (
    <div className="space-y-5">
      <PageTitle title={user.name} lede={k.akun.profilHint}>
        {hasDashboard && <ButtonLink href="/dashboard">{k.nav.dashboard}</ButtonLink>}
      </PageTitle>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card id="tiket" className="scroll-mt-24">
          <h2 className="mb-3 font-bold">{k.nav.tiketSaya}</h2>
          {myTickets.length === 0 ? (
            <Empty>{k.akun.belumTiket}</Empty>
          ) : (
            <ul className="space-y-2 text-sm">
              {myTickets.map(({ t, s }) => (
                <li key={t.id} className="flex flex-wrap items-center justify-between gap-2">
                  <Link href={`/tiket/${t.id}`} className="font-semibold underline">
                    {s.title}
                  </Link>
                  <Chip>{k.tiket.status[t.status]}</Chip>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card id="rapor" className="scroll-mt-24">
          <h2 className="mb-3 font-bold">{k.nav.rapor}</h2>
          {enrollments.length === 0 ? (
            <Empty>{k.akun.belumKelas}</Empty>
          ) : (
            <ul className="space-y-2 text-sm">
              {enrollments.map(({ enrollment: e, cls }) => (
                <li key={e.id} className="flex flex-wrap items-center gap-2">
                  <Link href={`/rapor/${cls.slug}`} className="font-semibold underline">
                    {cls.title}
                  </Link>
                  {/* Status mengikuti fase kelas: setelah Panen rapor sudah terbit (evaluasi A5). */}
                  {cls.phase === "panen" ? (
                    <Chip tone="mint">{k.akun.raporTerbit}</Chip>
                  ) : e.status === "terbuka" ? (
                    <Chip tone="mint">{namaFase(cls.phase)}</Chip>
                  ) : (
                    <Chip tone="warn">{k.akun.status[e.status]}</Chip>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card id="profil" className="scroll-mt-24">
          <h2 className="mb-3 font-bold">{k.akun.profil}</h2>
          <dl className="divide-y divide-line text-sm">
            {rows.map(([label, v]) => (
              <div key={label} className="flex justify-between gap-4 py-2">
                <dt className="text-ink-soft">{label}</dt>
                <dd className="text-right font-semibold">{v ?? "–"}</dd>
              </div>
            ))}
          </dl>
          <h3 className="mt-4 text-sm font-semibold text-ink-soft">{k.akun.duaGedung}</h3>
          <p className="text-sm">
            {k.akun.gedungTabur}:{" "}
            {enrollments.length
              ? k.akun.pesertaKelas(enrollments.length)
              : myTickets.length
                ? k.akun.tiketAktif
                : k.akun.belumTiket}{" "}
            · {k.akun.gedungKh}:{" "}
            {enrollments.length ? k.akun.status[enrollments[0]!.enrollment.status] : k.akun.belumKelas}
          </p>
        </Card>
        <Card id="pengaturan" className="scroll-mt-24 space-y-4">
          <h2 className="font-bold">{k.nav.pengaturan}</h2>
          <div>
            <h3 className="mb-2 text-sm font-semibold">{k.akun.notifikasi}</h3>
            <PushToggle mode={env.integration.push} />
          </div>
          <div>
            <h3 className="mb-2 text-sm font-semibold">{k.akun.persetujuan}</h3>
            {myConsents.length === 0 ? (
              <p className="text-sm text-ink-soft">{k.akun.persetujuanKosong}</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {myConsents.map(({ c, cls }) => (
                  <li key={c.id}>
                    ✓ {k.akun.consent[c.type]} {cls && <span className="text-ink-soft">· {cls}</span>}
                    <span className="block text-xs text-ink-soft">{tanggal(c.givenAt, true)}</span>
                  </li>
                ))}
              </ul>
            )}
            <Link href="/kebijakan-privasi" className="mt-2 inline-block text-sm text-green-700 underline">
              {k.app.kebijakan}
            </Link>
          </div>
          <form action={logout}>
            <Button variant="danger">{k.akun.keluar}</Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
