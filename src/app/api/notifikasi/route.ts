import { and, desc, eq, gt, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/session";
import { totalUnread } from "@/features/chat/service";
import { fail, handle, ok, sameOrigin } from "@/lib/http/json";

/** Polling ringan: notifikasi baru sejak `since` + jumlah belum dibaca. */
export async function GET(req: Request) {
  return handle(async () => {
    const user = await getCurrentUser();
    if (!user) return fail("Belum masuk", 401);
    const since = new URL(req.url).searchParams.get("since");
    const fresh = since
      ? await db
          .select()
          .from(notifications)
          .where(and(eq(notifications.userId, user.id), gt(notifications.createdAt, new Date(since))))
          .orderBy(desc(notifications.createdAt))
          .limit(5)
      : [];
    const [u] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(notifications)
      .where(and(eq(notifications.userId, user.id), isNull(notifications.readAt)));
    return ok({
      now: new Date().toISOString(),
      unread: u?.n ?? 0,
      chatUnread: await totalUnread(user),
      fresh: fresh.map((n) => ({ id: n.id, title: n.title, body: n.body, url: n.url })),
    });
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    if (!sameOrigin(req)) return fail("Asal permintaan tidak sah", 403);
    const user = await getCurrentUser();
    if (!user) return fail("Belum masuk", 401);
    await db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(and(eq(notifications.userId, user.id), isNull(notifications.readAt)));
    return ok();
  });
}
