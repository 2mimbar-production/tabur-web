import { notFound } from "next/navigation";
import { env } from "@/lib/env";
import { requireUser } from "@/lib/auth/session";
import { k } from "@/content/kamus";
import { rupiah } from "@/lib/format";
import { findPayment } from "@/features/pembayaran/handle-notification";
import { mockPayAction } from "@/features/pembayaran/actions";
import { Button, ButtonLink, Card, Chip, Notice } from "@/components/ui";

export const metadata = { title: k.bayar.judulDemo };

export default async function DemoBayarPage({ params }: { params: Promise<{ orderId: string }> }) {
  if (!env.demoMode) notFound();
  const orderId = decodeURIComponent((await params).orderId);
  const user = await requireUser(`/demo/bayar/${orderId}`);
  const p = await findPayment(orderId);
  if (!p) return <Notice tone="red">{k.bayar.tidakAda}</Notice>;
  if (p.userId !== user.id) return <Notice tone="red">{k.bayar.bukanMilikmu}</Notice>;
  const merchant = p.kind === "kelas" ? k.bayar.merchantKelas : k.bayar.merchantTarahum;

  return (
    <div className="mx-auto max-w-md">
      <Card className="space-y-4">
        <Chip tone="navy">Midtrans · {merchant}</Chip>
        <h1 className="font-display text-2xl font-black">{k.bayar.judulDemo}</h1>
        <p className="text-sm text-ink-soft">{k.bayar.ledeDemo}</p>
        <dl className="divide-y divide-line rounded-2xl border border-line text-sm">
          <div className="flex justify-between p-3">
            <dt className="text-ink-soft">Order</dt>
            <dd className="font-mono text-xs">{orderId}</dd>
          </div>
          <div className="flex justify-between p-3">
            <dt className="text-ink-soft">Total</dt>
            <dd className="font-bold">{rupiah(p.amount)}</dd>
          </div>
          <div className="flex justify-between p-3">
            <dt className="text-ink-soft">Status</dt>
            <dd>{k.bayar.status[p.status]}</dd>
          </div>
        </dl>
        {"akad" in p && p.akad && <blockquote className="rounded-2xl bg-cream p-3 text-sm italic">{p.akad}</blockquote>}
        {p.status === "paid" ? (
          <>
            <Notice tone="mint">{k.bayar.sudahSelesai}</Notice>
            <ButtonLink href={`/bayar/hasil/${encodeURIComponent(orderId)}`}>{k.app.lanjut}</ButtonLink>
          </>
        ) : (
          <form action={mockPayAction} className="grid grid-cols-2 gap-2">
            <input type="hidden" name="orderId" value={orderId} />
            <Button name="outcome" value="paid">
              {k.bayar.berhasil}
            </Button>
            <Button name="outcome" value="failed" variant="danger">
              {k.bayar.gagal}
            </Button>
          </form>
        )}
      </Card>
    </div>
  );
}
