import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { curation, publications } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/session";
import { k } from "@/content/kamus";
import { tanggal } from "@/lib/format";
import { canReadWork, getWork } from "@/features/kebun/service";
import { Card, Chip, Notice } from "@/components/ui";

export default async function KaryaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const row = await getWork(id);
  if (!row) notFound();
  const viewer = await getCurrentUser();
  const allowed = await canReadWork(viewer, row.w);
  const [cu] = await db.select().from(curation).where(eq(curation.workId, id)).limit(1);
  const [pub] = await db.select().from(publications).where(eq(publications.workId, id)).limit(1);

  return (
    <article className="mx-auto max-w-2xl">
      <div className="mb-2 flex flex-wrap gap-2">
        {cu?.mentorPick && <Chip>{k.karya.dipilihMentor}</Chip>}
        {cu?.pengampuPick && <Chip tone="warn">{k.karya.dipilihPengampu}</Chip>}
        {pub && !pub.withdrawnAt && <Chip tone="navy">{k.karya.terbit}</Chip>}
      </div>
      <h1 className="font-display text-4xl font-black">{row.w.title}</h1>
      <p className="mt-1 text-sm text-ink-soft">
        <Link href={`/kebun/${row.u.username}`} className="underline">
          {k.karya.oleh(row.u.name)}
        </Link>{" "}
        · {tanggal(row.w.submittedAt)}
      </p>
      <Card className="mt-6">
        {allowed ? (
          <div className="leading-relaxed whitespace-pre-wrap">{row.w.body || "—"}</div>
        ) : (
          <Notice>{k.karya.terkunci}</Notice>
        )}
      </Card>
    </article>
  );
}
