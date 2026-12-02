import { eq } from "drizzle-orm";
import { db } from "@/db";
import { classes, seminars } from "@/db/schema";
import { requireUser } from "@/lib/auth/session";
import { k } from "@/content/kamus";
import { rupiah } from "@/lib/format";
import { findPayment } from "@/features/pembayaran/handle-notification";
import { ButtonLink, Card, Notice } from "@/components/ui";
import { PushToggle } from "@/components/pwa/push-toggle";
import { env } from "@/lib/env";

export const metadata = { title: k.bayar.hasilJudul.paid };

/** Halaman setelah pembayaran (Midtrans finish redirect atau tiruan). */
export default async function HasilBayar({ params }: { params: Promise<{ orderId: string }> }) {
  const orderId = decodeURIComponent((await params).orderId);
  const user = await requireUser(`/bayar/hasil/${orderId}`);
  const p = await findPayment(orderId);
  if (!p || p.userId !== user.id) return <Notice tone="red">{k.bayar.tidakAda}</Notice>;

  let next: { href: string; label: string } = { href: "/", label: k.nav.beranda };
  let retry: string | null = null;
  if (p.kind === "kelas" && p.refId) {
    const [c] = await db.select().from(classes).where(eq(classes.id, p.refId)).limit(1);
    next = { href: `/kelas/${c?.slug}/masuk`, label: k.bayar.keKelas };
    retry = `/kelas/${c?.slug}`;
  } else if (p.kind === "sedekah_tiket") {
    if ("ticketId" in p && p.ticketId) next = { href: `/tiket/${p.ticketId}?baru=1`, label: k.bayar.lihatTiket };
    if (p.refId) {
      const [s] = await db.select().from(seminars).where(eq(seminars.id, p.refId)).limit(1);
      retry = `/seminar/${s?.slug}`;
    }
  } else if (p.kind === "wakaf") {
    next = { href: "/amal-club", label: k.bayar.keAmal };
    retry = "/amal-club";
  }

  return (
    <div className="mx-auto max-w-md">
      <Card className="space-y-4 text-center">
        <h1 className="font-display text-3xl font-black">{k.bayar.hasilJudul[p.status]}</h1>
        <p className="text-lg font-bold">{rupiah(p.amount)}</p>
        {p.status === "paid" ? (
          <>
            {p.kind === "kelas" && <Notice tone="mint">{k.kelas.menungguKh}</Notice>}
            <ButtonLink href={next.href} className="w-full">
              {next.label}
            </ButtonLink>
            {p.kind === "kelas" && (
              <div className="rounded-2xl bg-cream p-4 text-left">
                <PushToggle mode={env.integration.push} prompt />
              </div>
            )}
          </>
        ) : (
          retry && (
            <ButtonLink href={retry} className="w-full">
              {k.bayar.cobaLagi}
            </ButtonLink>
          )
        )}
      </Card>
    </div>
  );
}
