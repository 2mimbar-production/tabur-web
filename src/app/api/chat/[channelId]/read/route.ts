import { getCurrentUser } from "@/lib/auth/session";
import { markRead } from "@/features/chat/service";
import { fail, handle, ok, sameOrigin } from "@/lib/http/json";

export async function POST(req: Request, { params }: { params: Promise<{ channelId: string }> }) {
  return handle(async () => {
    if (!sameOrigin(req)) return fail("Asal permintaan tidak sah", 403);
    const user = await getCurrentUser();
    if (!user) return fail("Belum masuk", 401);
    await markRead(user, (await params).channelId);
    return ok();
  });
}
