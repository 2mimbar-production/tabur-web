import Link from "@/components/link";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { amalPrograms } from "@/db/schema";
import { k } from "@/content/kamus";
import { rupiah } from "@/lib/format";
import { getCurrentUser } from "@/lib/auth/session";
import { Button, Card, Chip, Input, Notice } from "@/components/ui";
import { mockDonateAction } from "./actions";

export const dynamic = "force-dynamic";
const OPSI = [50_000, 100_000, 250_000, 500_000];

/** Tiruan halaman fundraiser Tarahum (mode demo). */
export default async function FundraiserTiruan({
  params,
  searchParams,
}: {
  params: Promise<{ fundraiserId: string }>;
  searchParams: Promise<{ hasil?: string }>;
}) {
  const fid = (await params).fundraiserId;
  const { hasil } = await searchParams;
  const [p] = await db.select().from(amalPrograms).where(eq(amalPrograms.tarahumFundraiserId, fid)).limit(1);
  const user = await getCurrentUser();
  const t = k.demoTarahum;
  return (
    <div className="mx-auto max-w-md space-y-4">
      <Chip tone="warn">{t.badge}</Chip>
      <p className="text-sm text-ink-soft">{t.lede}</p>
      {!p ? (
        <Notice tone="red">{t.tidakAda}</Notice>
      ) : (
        <Card className="space-y-4">
          <div>
            <p className="font-mono text-xs text-ink-soft">{fid}</p>
            <h1 className="font-display text-2xl font-black">{p.title}</h1>
          </div>
          {hasil === "berhasil" && <Notice tone="mint">{t.berhasil}</Notice>}
          {hasil === "gagal" && <Notice tone="red">{t.gagalInfo}</Notice>}
          {hasil === "nominal" && <Notice tone="red">{t.nominalSalah}</Notice>}
          <form action={mockDonateAction} className="space-y-3">
            <input type="hidden" name="fundraiserId" value={fid} />
            <fieldset className="grid grid-cols-2 gap-2">
              <legend className="mb-2 text-sm font-semibold">{t.nominal}</legend>
              {OPSI.map((v, i) => (
                <label
                  key={v}
                  className="flex cursor-pointer items-center gap-2 rounded-2xl border border-line p-3 text-sm font-semibold has-[:checked]:border-green-700 has-[:checked]:bg-mint"
                >
                  <input type="radio" name="amount" value={v} defaultChecked={i === 1} />
                  {rupiah(v)}
                </label>
              ))}
              <label className="col-span-2 flex cursor-pointer items-center gap-2 rounded-2xl border border-line p-3 text-sm has-[:checked]:border-green-700">
                <input type="radio" name="amount" value="custom" />
                <Input
                  name="custom"
                  type="number"
                  inputMode="numeric"
                  min={10000}
                  step={1000}
                  placeholder={k.sedekah.nominalLain}
                  aria-label={k.sedekah.nominalLain}
                />
              </label>
            </fieldset>
            <label className="block text-sm font-semibold">
              {t.nama}
              <Input name="name" defaultValue={user?.name ?? ""} className="mt-1" />
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="consent" defaultChecked />
              {t.izin}
            </label>
            <div className="flex flex-col gap-2">
              <Button name="hasil" value="berhasil">
                {t.bayar}
              </Button>
              <Button name="hasil" value="gagal" variant="secondary">
                {t.gagal}
              </Button>
            </div>
          </form>
          <Link
            href={`/amal-club/${p.slug}`}
            className="block text-center text-sm font-semibold text-green-700 hover:underline"
          >
            ← {t.kembali}
          </Link>
        </Card>
      )}
    </div>
  );
}
