import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { k } from "@/content/kamus";
import { staffAccess } from "@/features/panitia/service";
import { LamanScan } from "@/components/panitia/laman-scan";
import { Notice } from "@/components/ui";

export const metadata = { title: k.panitia.judul };
export const dynamic = "force-dynamic";

/** Laman scan panitia. Hak akses dicek di server; API-nya juga mengecek ulang. */
export default async function LamanPanitia({ params }: { params: Promise<{ seminar: string }> }) {
  const slug = (await params).seminar;
  const user = await requireUser(`/panitia/${slug}`);
  const access = await staffAccess(user, slug);
  if (!access) redirect("/akses-ditolak");
  return (
    <div className="space-y-4">
      {access.seminar.status === "selesai" && <Notice>{k.panitia.seminarSelesai}</Notice>}
      <LamanScan
        slug={access.seminar.slug}
        title={access.seminar.title}
        me={{ id: user.id, name: user.name, isHost: access.isHost }}
      />
    </div>
  );
}
