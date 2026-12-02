import { getCurrentUser } from "@/lib/auth/session";
import { listChannels } from "@/features/chat/service";
import { fail, handle, ok } from "@/lib/http/json";

export async function GET() {
  return handle(async () => {
    const user = await getCurrentUser();
    if (!user) return fail("Belum masuk", 401);
    return ok({ channels: await listChannels(user), me: { id: user.id, name: user.name } });
  });
}
