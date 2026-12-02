import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { classes, consents, seminars, tickets } from "@/db/schema";
import { requireUser } from "@/lib/auth/session";
import { env } from "@/lib/env";
import { k, peran } from "@/content/kamus";
import { tanggal } from "@/lib/format";
import { activeEnrollmentsOf } from "@/features/kelas/service";
import { logout } from "@/features/akun/actions";
import { Button, Card, Chip, PageTitle } from "@/components/ui";
import { PushToggle } from "@/components/pwa/push-toggle";

export const metadata = { title: k.akun.judul };

export default async function AkunPage() {
  const user = await requireUser("/akun");
  const [myTickets, enrollments, myConsents] = await Promise.all([
    db
      .select({ t: tickets, s: seminars })
      .from(tickets)
      .innerJoin(seminars, eq(seminars.id, tickets.seminarId))
      .where(eq(tickets.userId, user.id)),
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

  return (
    <div className="space-y-5">
      <PageTitle title={user.name} lede={k.akun.profilHint} />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 font-bold">{k.akun.profil}</h2>
          <dl className="divide-y divide-line text-sm">
            {rows.map(([label, v]) => (
              <div key={label} className="flex justify-between gap-4 py-2">
                <dt className="text-ink-soft">{label}</dt>
                <dd className="text-right font-semibold">{v ?? "–"}</dd>
              </div>
            ))}
          </dl>
        </Card>
        <Card>
          <h2 className="mb-3 font-bold">{k.akun.duaGedung}</h2>
          <h3 className="text-sm font-semibold text-ink-soft">{k.akun.gedungTabur}</h3>
          <ul className="mt-1 mb-4 space-y-1 text-sm">
            {myTickets.length === 0 && <li>{k.akun.belumTiket}</li>}
            {myTickets.map(({ t, s }) => (
              <li key={t.id}>
                <Link href={`/tiket/${t.id}`} className="underline">
                  {k.akun.tiketAktif}: {s.title}
                </Link>{" "}
                <Chip>{k.tiket.status[t.status]}</Chip>
              </li>
            ))}
          </ul>
          <h3 className="text-sm font-semibold text-ink-soft">{k.akun.gedungKh}</h3>
          <ul className="mt-1 space-y-1 text-sm">
            {enrollments.length === 0 && <li>{k.akun.belumKelas}</li>}
            {enrollments.map(({ enrollment: e, cls }) => (
              <li key={e.id} className="flex flex-wrap items-center gap-2">
                <Link href={`/kelas/${cls.slug}/masuk`} className="underline">
                  {cls.title}
                </Link>
                <Chip tone={e.status === "terbuka" ? "mint" : "warn"}>{k.akun.status[e.status]}</Chip>
                {e.stage && <Chip tone="navy">{e.stage}</Chip>}
                {e.lastVideo && (
                  <span className="text-xs text-ink-soft">{k.rapor.sedangDisimak(e.lastVideo.percent)}</span>
                )}
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <h2 className="mb-3 font-bold">{k.akun.persetujuan}</h2>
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
          <Link href="/kebijakan-privasi" className="mt-3 inline-block text-sm text-green-700 underline">
            {k.app.kebijakan}
          </Link>
        </Card>
        <Card>
          <h2 className="mb-3 font-bold">{k.akun.notifikasi}</h2>
          <PushToggle mode={env.integration.push} />
        </Card>
      </div>
      <form action={logout}>
        <Button variant="danger">{k.akun.keluar}</Button>
      </form>
    </div>
  );
}
