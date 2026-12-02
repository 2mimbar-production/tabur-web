import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { pushSubscriptions } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/session";
import { fail, handle, ok, sameOrigin } from "@/lib/http/json";

const sub = z.object({
  endpoint: z.string().url(),
  keys: z.object({ p256dh: z.string(), auth: z.string() }),
});

export async function POST(req: Request) {
  return handle(async () => {
    if (!sameOrigin(req)) return fail("Asal permintaan tidak sah", 403);
    const user = await getCurrentUser();
    if (!user) return fail("Belum masuk", 401);
    const parsed = sub.safeParse(await req.json());
    if (!parsed.success) return fail("Langganan tidak valid");
    await db
      .insert(pushSubscriptions)
      .values({ userId: user.id, endpoint: parsed.data.endpoint, keys: parsed.data.keys })
      .onConflictDoUpdate({ target: pushSubscriptions.endpoint, set: { userId: user.id, keys: parsed.data.keys } });
    return ok();
  });
}

export async function DELETE(req: Request) {
  return handle(async () => {
    if (!sameOrigin(req)) return fail("Asal permintaan tidak sah", 403);
    const user = await getCurrentUser();
    if (!user) return fail("Belum masuk", 401);
    const { endpoint } = (await req.json()) as { endpoint?: string };
    if (endpoint) await db.delete(pushSubscriptions).where(eq(pushSubscriptions.endpoint, endpoint));
    return ok();
  });
}
