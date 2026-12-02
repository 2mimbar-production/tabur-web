import { getCurrentUser } from "@/lib/auth/session";
import { k } from "@/content/kamus";
import { rupiah } from "@/lib/format";
import { listProducts, myPreorders } from "@/features/toko/service";
import { cancelPreorderAction, preorderAction } from "@/features/toko/actions";
import { Button, ButtonLink, Card, Chip, Empty, PageTitle } from "@/components/ui";

export const metadata = { title: k.toko.judul };

export default async function Toko() {
  const user = await getCurrentUser();
  const [products, mine] = await Promise.all([listProducts(), user ? myPreorders(user.id) : []]);
  return (
    <div className="space-y-8">
      <PageTitle title={k.toko.judul} lede={k.toko.lede} />
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {products.map((p) => (
          <li key={p.id}>
            <Card className="flex h-full flex-col p-4">
              <div
                className="mb-3 aspect-square rounded-2xl"
                style={{ background: p.color ?? "#e3eed8" }}
                aria-hidden
              />
              <Chip className="self-start">{k.toko.preorder}</Chip>
              <h2 className="mt-2 font-bold">{p.name}</h2>
              {p.description && <p className="text-sm text-ink-soft">{p.description}</p>}
              <p className="mt-2 flex-1 font-semibold">{p.price === null ? k.app.hargaMenyusul : rupiah(p.price)}</p>
              {user ? (
                <form action={preorderAction} className="mt-3 flex gap-2">
                  <input type="hidden" name="productId" value={p.id} />
                  <label className="sr-only" htmlFor={`qty-${p.id}`}>
                    {k.toko.jumlah}
                  </label>
                  <input
                    id={`qty-${p.id}`}
                    name="qty"
                    type="number"
                    min={1}
                    max={20}
                    defaultValue={1}
                    className="w-16 rounded-full border border-line px-3 text-center"
                  />
                  <Button className="flex-1" disabled={p.status !== "preorder"}>
                    {k.toko.pesan}
                  </Button>
                </form>
              ) : (
                <ButtonLink href="/masuk?lanjut=/toko" variant="secondary" className="mt-3">
                  {k.toko.masukDulu}
                </ButtonLink>
              )}
            </Card>
          </li>
        ))}
      </ul>
      {user && (
        <section id="pesanan" aria-labelledby="pesanan-judul">
          <h2 id="pesanan-judul" className="font-display mb-3 text-xl font-black">
            {k.toko.pesananmu}
          </h2>
          {mine.length === 0 ? (
            <Empty>{k.toko.kosong}</Empty>
          ) : (
            <ul className="space-y-2">
              {mine.map((m) => (
                <li
                  key={m.p.id}
                  className="flex items-center justify-between rounded-2xl border border-line bg-white p-3 text-sm"
                >
                  <span>
                    <b>{m.name}</b> × {m.p.qty}
                  </span>
                  <form action={cancelPreorderAction}>
                    <input type="hidden" name="preorderId" value={m.p.id} />
                    <Button variant="ghost" className="min-h-9">
                      {k.toko.batalkan}
                    </Button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
