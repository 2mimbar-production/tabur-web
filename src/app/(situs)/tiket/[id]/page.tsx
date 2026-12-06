import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import QRCode from "qrcode";
import { db } from "@/db";
import { seminars, tickets } from "@/db/schema";
import { requireUser } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { k } from "@/content/kamus";
import { tanggal, namaPanggilan } from "@/lib/format";
import { inviteEligible } from "@/features/tiket/service";
import { surveyAction } from "@/features/tiket/actions";
import { ButtonLink, Card, Chip, Notice } from "@/components/ui";

export const metadata = { title: k.tiket.eTiket };

export default async function TiketPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ baru?: string; survei?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser(`/tiket/${id}`);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [row] = await db
    .select({ t: tickets, s: seminars })
    .from(tickets)
    .innerJoin(seminars, eq(seminars.id, tickets.seminarId))
    .where(eq(tickets.id, id))
    .limit(1);
  if (!row) notFound();
  if (row.t.userId !== user.id && !can(user.role, "seminar.checkin")) {
    return <Notice tone="red">{k.tiket.bukanMilikmu}</Notice>;
  }
  const { t, s } = row;
  const qr = await QRCode.toDataURL(t.code, { margin: 1, width: 360, color: { dark: "#1b2616", light: "#ffffff" } });
  const invited = await inviteEligible(t.userId, s.id);
  const tone = t.status === "aktif" ? "mint" : t.status === "hadir" ? "navy" : "red";

  return (
    <div className="mx-auto max-w-md space-y-4">
      {sp.baru && (
        <h1 className="font-display text-center text-3xl font-black">{k.tiket.selamat(namaPanggilan(user.name))}</h1>
      )}
      <Card className="overflow-hidden p-0">
        <div className="bg-hero p-6 text-white">
          <Chip tone="dark">{k.tiket.eTiket}</Chip>
          <h2 className="font-display mt-2 text-3xl font-black">{s.title}</h2>
          <p className="text-sm text-white/80">
            {s.startsAt ? tanggal(s.startsAt, true) : k.app.tanggalMenyusul} · {s.venue ?? k.app.lokasiMenyusul}
          </p>
        </div>
        <div className="flex flex-col items-center gap-3 p-6">
          {/* eslint-disable-next-line @next/next/no-img-element -- data URL QR dibuat di server */}
          <img
            src={qr}
            alt={`${k.tiket.kode}: ${t.code}`}
            width={220}
            height={220}
            className={t.status === "hangus" ? "opacity-30" : ""}
          />
          <p className="font-mono text-xl font-bold tracking-widest">{t.code}</p>
          <Chip tone={tone}>{k.tiket.status[t.status]}</Chip>
          <p className="text-center text-sm text-ink-soft">{k.tiket.tunjukkan}</p>
        </div>
      </Card>
      {invited && <Notice tone="mint">{k.tiket.undangan}</Notice>}
      {t.status === "hadir" && t.userId === user.id && (
        <Card>
          {sp.survei ? (
            <p className="text-sm font-semibold text-green-700">{k.tiket.surveyTerima}</p>
          ) : (
            <form action={surveyAction}>
              <input type="hidden" name="ticketId" value={t.id} />
              <h3 className="font-bold">{k.tiket.surveyJudul}</h3>
              <p className="text-sm text-ink-soft">{k.tiket.surveyLede}</p>
              <div className="mt-3 flex gap-2">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    name="skor"
                    value={n}
                    className="size-11 rounded-full border border-line font-bold hover:bg-mint"
                  >
                    {n}
                  </button>
                ))}
              </div>
            </form>
          )}
        </Card>
      )}
      <ButtonLink href="/kelas" variant="secondary" className="w-full">
        {k.beranda.lihatKelas}
      </ButtonLink>
    </div>
  );
}
