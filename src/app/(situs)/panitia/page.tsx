import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { k } from "@/content/kamus";
import { panitiaSeminars } from "@/features/panitia/service";
import { ButtonLink, Card, Empty, PageTitle } from "@/components/ui";

export const metadata = { title: k.panitia.judul };
export const dynamic = "force-dynamic";

/** Daftar seminar tempat user bertugas sebagai panitia (SPEC §6.1a). Satu seminar → langsung dibuka. */
export default async function PanitiaPage() {
  const user = await requireUser("/panitia");
  const list = await panitiaSeminars(user);
  if (list.length === 1) redirect(`/panitia/${list[0]!.slug}`);
  return (
    <div className="space-y-5">
      <PageTitle title={k.panitia.judul} lede={k.panitia.daftarLede} />
      {list.length === 0 ? (
        <div className="space-y-4">
          <Empty>{k.panitia.kosong}</Empty>
          <p className="text-sm text-ink-soft">{k.panitia.kosongPetunjuk}</p>
          <ButtonLink href="/" variant="secondary">
            {k.panitia.keBeranda}
          </ButtonLink>
        </div>
      ) : (
        <ul className="space-y-3">
          {list.map((s) => (
            <li key={s.id}>
              <Card className="flex flex-wrap items-center justify-between gap-3">
                <b>{s.title}</b>
                <ButtonLink href={`/panitia/${s.slug}`} className="min-h-12">
                  {k.panitia.buka}
                </ButtonLink>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
