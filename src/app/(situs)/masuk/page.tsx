import Image from "next/image";
import { redirect } from "next/navigation";
import { k, peran } from "@/content/kamus";
import { env } from "@/lib/env";
import { getCurrentUser } from "@/lib/auth/session";
import { demoAccountsFor } from "@/integrations/thalib/demo-accounts";
import { demoLogin } from "@/features/akun/actions";
import { Card, Notice } from "@/components/ui";
import { IconThalib } from "@/components/icons";

export const metadata = { title: k.masuk.judul };

export default async function MasukPage({
  searchParams,
}: {
  searchParams: Promise<{ lanjut?: string; reset?: string; galat?: string }>;
}) {
  const sp = await searchParams;
  const next = sp.lanjut && sp.lanjut.startsWith("/") && !sp.lanjut.startsWith("//") ? sp.lanjut : "/";
  const user = await getCurrentUser();
  if (user && !env.demoMode) redirect(next);
  const thalibReady = env.integration.thalib === "real";
  const roles = ["petani", "mentor", "pengampu", "host", "owner"] as const;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {sp.reset && <Notice tone="mint">{k.demo.resetSelesai}</Notice>}
      {sp.galat && <Notice tone="red">{k.masuk.gagal}</Notice>}
      <Card className="mx-auto max-w-md text-center">
        <Image
          src="/logo-tabur.png"
          alt={k.app.name}
          width={604}
          height={170}
          className="mx-auto h-12 w-auto brightness-0"
        />
        <h1 className="font-display mt-3 text-2xl font-black">{k.masuk.judul}</h1>
        <p className="mt-2 text-sm text-ink-soft">{k.masuk.lede}</p>
        {thalibReady ? (
          <a
            href={`/api/auth/thalib/login?lanjut=${encodeURIComponent(next)}`}
            className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-3 rounded-full bg-kh-navy px-6 font-semibold text-white"
          >
            <IconThalib /> {k.masuk.tombol}
          </a>
        ) : (
          <>
            <button
              disabled
              className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-3 rounded-full bg-kh-navy px-6 font-semibold text-white opacity-60"
            >
              <IconThalib /> {k.masuk.tombol}
            </button>
            <p className="mt-2 text-xs text-ink-soft">{k.masuk.thalibBelumSiap}</p>
          </>
        )}
      </Card>

      {env.demoMode && (
        <section aria-labelledby="demo-akun">
          <h2 id="demo-akun" className="font-display text-xl font-black">
            {k.masuk.demoJudul}
          </h2>
          <p className="mb-4 text-sm text-ink-soft">{k.masuk.demoLede}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            {[...roles, "panitia" as const].map((r) => (
              <Card key={r} className="p-4">
                <h3 className="font-display mb-2 font-extrabold">
                  {r === "panitia" ? k.masuk.panitiaJudul : peran[r]}
                </h3>
                <ul className="space-y-1">
                  {demoAccountsFor(r).map((a) => (
                    <li key={a.username}>
                      <form action={demoLogin}>
                        <input type="hidden" name="username" value={a.username} />
                        <input type="hidden" name="next" value={next} />
                        <button className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm hover:bg-mint">
                          <span className="font-semibold">{a.name}</span>
                          <span className="text-xs text-ink-soft">
                            {a.group !== undefined
                              ? k.masuk.demoKelompok(a.group)
                              : r === "panitia"
                                ? k.masuk.panitiaHint
                                : r === "petani"
                                  ? k.masuk.petaniBaru
                                  : ""}
                          </span>
                        </button>
                      </form>
                    </li>
                  ))}
                </ul>
              </Card>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
