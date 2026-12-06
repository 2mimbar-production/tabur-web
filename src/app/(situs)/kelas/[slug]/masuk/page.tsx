import { notFound } from "next/navigation";
import { env } from "@/lib/env";
import { requireUser } from "@/lib/auth/session";
import { k } from "@/content/kamus";
import { getClassBySlug, getEnrollment } from "@/features/kelas/service";
import { ButtonLink, Card, Chip, Notice } from "@/components/ui";
import { PushToggle } from "@/components/pwa/push-toggle";
import { AutoRedirect } from "./auto-redirect";

export const metadata = { title: k.kh.nama };

/** Halaman peralihan "Kamu memasuki Kursi Hikmah" lalu redirect (SPEC §5). */
export default async function Peralihan({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await requireUser(`/kelas/${slug}/masuk`);
  const c = await getClassBySlug(slug);
  if (!c) notFound();
  const e = await getEnrollment(c.id, user.id);
  const siap = e?.status === "terbuka";
  const judul = siap ? k.kelas.peralihanJudul : e ? k.kelas.peralihanJudulBelumBuka : k.kelas.peralihanJudulBelumDaftar;
  const target = env.demoMode ? `/demo/kursi-hikmah/${c.slug}` : (e?.classUrl ?? null);

  return (
    <div className="mx-auto max-w-lg">
      <Card className="space-y-4 bg-kh-navy text-center text-white">
        <Chip tone="dark">{k.kh.lencana}</Chip>
        <h1 className="font-display text-3xl font-black">{judul}</h1>
        {siap && <p className="text-white/80">{k.kelas.peralihanLede}</p>}
        {siap && target ? (
          <>
            <ButtonLink href={target} variant="light" className="w-full">
              {k.kelas.peralihanTombol}
            </ButtonLink>
            <AutoRedirect to={target} />
          </>
        ) : (
          <>
            <Notice>{e ? k.kelas.peralihanBelum : k.kh.belumTerdaftar}</Notice>
            <ButtonLink href={`/kelas/${c.slug}`} variant="light" className="w-full">
              {k.kelas.peralihanLihatKelas}
            </ButtonLink>
          </>
        )}
      </Card>
      {siap && (
        <Card className="mt-4">
          <PushToggle mode={env.integration.push} prompt />
        </Card>
      )}
    </div>
  );
}
