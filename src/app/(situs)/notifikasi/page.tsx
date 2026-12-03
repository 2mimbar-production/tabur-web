import Link from "@/components/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { requireUser } from "@/lib/auth/session";
import { k } from "@/content/kamus";
import { tanggal } from "@/lib/format";
import { Empty, PageTitle, cx } from "@/components/ui";
import { MarkAllRead } from "./mark-all-read";

export const metadata = { title: k.notifikasi.judul };

export default async function NotifikasiPage() {
  const user = await requireUser("/notifikasi");
  const items = await db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, user.id))
    .orderBy(desc(notifications.createdAt))
    .limit(50);
  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle title={k.notifikasi.judul}>{items.some((n) => !n.readAt) && <MarkAllRead />}</PageTitle>
      {items.length === 0 ? (
        <Empty>{k.notifikasi.kosong}</Empty>
      ) : (
        <ul className="space-y-2">
          {items.map((n) => (
            <li key={n.id}>
              <Link
                href={n.url}
                className={cx(
                  "block rounded-2xl border p-4",
                  n.readAt ? "border-line bg-white" : "border-leaf bg-mint",
                )}
              >
                <b className="block">{n.title}</b>
                <span className="block text-sm text-ink-soft">{n.body}</span>
                <span className="mt-1 block text-xs text-ink-soft">{tanggal(n.createdAt, true)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
