import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { getClassById } from "@/features/kelas/service";
import { Paragraf } from "@/components/paragraf";
import { getSeminarBySlug, getUserTicket, ticketCount } from "@/features/tiket/service";
import { k } from "@/content/kamus";
import { program } from "@/config/program";
import { tanggal } from "@/lib/format";
import { ButtonLink, Card, Notice, Progress } from "@/components/ui";
import { TicketWizard } from "./ticket-wizard";
import {
  Bagian,
  BingkaiKertas,
  HalamanPenuh,
  HeroHalaman,
  KeteranganGelap,
  tombolBesar,
} from "@/components/layout/bagian";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const s = await getSeminarBySlug((await params).slug);
  return { title: s?.title ?? k.seminar.judul };
}

export default async function SeminarPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const seminar = await getSeminarBySlug(slug);
  if (!seminar) notFound();
  const user = await getCurrentUser();
  // Draf hanya bisa dipratinjau host/owner.
  const pratinjau = seminar.status === "draf";
  if (pratinjau && !(user && can(user.role, "content.manage"))) notFound();
  const [n, ticket, kelas] = await Promise.all([
    ticketCount(seminar.id),
    user ? getUserTicket(seminar.id, user.id) : null,
    seminar.classId ? getClassById(seminar.classId) : null,
  ]);
  const full = n >= seminar.capacity;
  const open = seminar.status === "buka";

  return (
    <HalamanPenuh>
      <HeroHalaman
        atas={pratinjau && <Notice>{k.host.acara.draf}</Notice>}
        label={
          <>
            {k.seminar.judul} · <span className="sorot">{k.seminar.gratis}</span>
          </>
        }
        title={seminar.title}
        lede={seminar.theme}
        aside={<BingkaiKertas imageId={seminar.imageId} />}
      >
        <KeteranganGelap
          items={[
            { label: k.seminar.pembicara, value: seminar.speaker },
            {
              label: k.beranda.tanggal,
              value: seminar.startsAt ? tanggal(seminar.startsAt, true) : k.app.tanggalMenyusul,
            },
            { label: k.beranda.tempat, value: seminar.venue ?? k.app.lokasiMenyusul },
          ]}
        />
        <div className="max-w-lg space-y-2">
          <Progress value={n} max={seminar.capacity} label={k.seminar.kuota} tone="gelap" />
          <p className="text-sm text-kabut">{k.seminar.terisi(n, seminar.capacity)}</p>
        </div>
      </HeroHalaman>

      <Bagian innerClassName="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_1.1fr]">
        <div className="space-y-6">
          {seminar.description && <Paragraf teks={seminar.description} className="leading-relaxed" />}
          {seminar.rundown.length > 0 && (
            <Card className="p-6 sm:p-7">
              <h2 className="font-display mb-4 text-2xl font-semibold">{k.seminar.susunanAcara}</h2>
              <ol className="space-y-3">
                {seminar.rundown.map((r, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="font-display w-14 shrink-0 font-semibold text-[#8a9487] tabular-nums">
                      {r.waktu}
                    </span>
                    <span>{r.acara}</span>
                  </li>
                ))}
              </ol>
            </Card>
          )}
        </div>

        <section aria-label={k.seminar.daftar} className="lg:row-start-1 lg:col-start-2">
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
      </Bagian>

      {kelas && kelas.status !== "draf" && (
        <Bagian tone="arang" pola innerClassName="flex flex-wrap items-center justify-between gap-8 sm:py-16">
          <div className="flex min-w-0 flex-[999_1_420px] flex-col gap-3">
            <h2 className="font-display text-3xl leading-[1.1] font-medium sm:text-4xl">{k.seminar.kelasLanjutan}</h2>
            <p className="max-w-lg leading-relaxed text-kabut">{k.seminar.kelasLanjutanLede(kelas.title)}</p>
          </div>
          <ButtonLink href={`/kelas/${kelas.slug}`} variant="light" className={tombolBesar}>
            {k.seminar.lihatKelas}
          </ButtonLink>
        </Bagian>
      )}
    </HalamanPenuh>
  );
}
