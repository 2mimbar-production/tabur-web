import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { getSeminarBySlug, getUserTicket, ticketCount } from "@/features/tiket/service";
import { k } from "@/content/kamus";
import { program } from "@/config/program";
import { tanggal } from "@/lib/format";
import { ButtonLink, Card, Chip, Notice, Progress } from "@/components/ui";
import { TicketWizard } from "./ticket-wizard";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const s = await getSeminarBySlug((await params).slug);
  return { title: s?.title ?? k.seminar.judul };
}

export default async function SeminarPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const seminar = await getSeminarBySlug(slug);
  if (!seminar || seminar.status === "draf") notFound();
  const user = await getCurrentUser();
  const [n, ticket] = await Promise.all([ticketCount(seminar.id), user ? getUserTicket(seminar.id, user.id) : null]);
  const full = n >= seminar.capacity;
  const open = seminar.status === "buka";

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_1.1fr]">
      <section>
        <Chip>
          {k.seminar.judul} · {k.seminar.gratis}
        </Chip>
        <h1 className="font-display mt-3 text-4xl font-black sm:text-5xl">{seminar.title}</h1>
        {seminar.theme && <p className="mt-2 text-lg text-ink-soft">{seminar.theme}</p>}
        {seminar.description && <p className="mt-4">{seminar.description}</p>}
        <dl className="mt-6 grid grid-cols-2 gap-3 text-sm">
          <Card className="p-4">
            <dt className="text-ink-soft">{k.seminar.pembicara}</dt>
            <dd className="font-semibold">{seminar.speaker}</dd>
          </Card>
          <Card className="p-4">
            <dt className="text-ink-soft">{k.seminar.waktu}</dt>
            <dd className="font-semibold">
              {seminar.startsAt ? tanggal(seminar.startsAt, true) : k.app.tanggalMenyusul}
            </dd>
            <dd className="text-ink-soft">{seminar.venue ?? k.app.lokasiMenyusul}</dd>
          </Card>
        </dl>
        <div className="mt-4 space-y-2">
          <Progress value={n} max={seminar.capacity} label={k.seminar.kuota} />
          <p className="text-xs text-ink-soft">{k.seminar.terisi(n, seminar.capacity)}</p>
        </div>
      </section>

      <section aria-label={k.seminar.daftar}>
        {ticket ? (
          <Card>
            <Notice tone="mint">{k.seminar.sudahPunya}</Notice>
            <ButtonLink href={`/tiket/${ticket.id}`} className="mt-4">
              {k.seminar.lihatTiket}
            </ButtonLink>
          </Card>
        ) : !open ? (
          <Card>
            <Notice>{k.seminar.tutup}</Notice>
          </Card>
        ) : full ? (
          <Card>
            <Notice>{k.seminar.penuh}</Notice>
            <button
              disabled
              className="mt-4 min-h-11 rounded-full bg-ink-soft/40 px-5 text-sm font-semibold text-white"
            >
              {k.seminar.daftar}
            </button>
          </Card>
        ) : !user ? (
          <Card>
            <ol className="mb-4 flex flex-wrap gap-2 text-xs">
              {k.seminar.langkah.map((l, i) => (
                <li key={l} className="rounded-full bg-mint px-3 py-1 font-semibold text-green-700">
                  {i + 1}. {l}
                </li>
              ))}
            </ol>
            <ButtonLink href={`/masuk?lanjut=/seminar/${slug}`}>{k.seminar.masukDulu}</ButtonLink>
          </Card>
        ) : (
          <TicketWizard
            slug={seminar.slug}
            title={seminar.title}
            fields={seminar.ticketFields}
            sedekahOptions={[...program.sedekahOptions]}
            profile={{
              nama: user.name,
              email: user.email,
              whatsapp: user.phone,
              gender: user.gender ? k.akun.gender[user.gender] : null,
              lahir: user.birthDate,
              kota: user.city,
            }}
          />
        )}
      </section>
    </div>
  );
}
