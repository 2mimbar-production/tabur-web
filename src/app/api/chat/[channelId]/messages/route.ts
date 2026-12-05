import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { listMessages, postMessage } from "@/features/chat/service";
import { fail, handle, ok, sameOrigin } from "@/lib/http/json";

type Ctx = { params: Promise<{ channelId: string }> };
const uuid = z.string().uuid();

export async function GET(req: Request, { params }: Ctx) {
  return handle(async () => {
    const user = await getCurrentUser();
    if (!user) return fail("Belum masuk", 401);
    const { channelId } = await params;
    if (!uuid.safeParse(channelId).success) return fail("Kanal tidak valid", 404);
    const sp = new URL(req.url).searchParams;
    const data = await listMessages(user, channelId, {
      before: sp.get("before") ?? undefined,
      after: sp.get("after") ?? undefined,
    });
    return ok(data);
  });
}

const body = z.object({
  body: z.string().min(1).max(2000),
  replyTo: z.string().uuid().nullish(),
  pengumuman: z.boolean().optional(),
});

export async function POST(req: Request, { params }: Ctx) {
  return handle(async () => {
    if (!sameOrigin(req)) return fail("Asal permintaan tidak sah", 403);
    const user = await getCurrentUser();
    if (!user) return fail("Belum masuk", 401);
    const { channelId } = await params;
    if (!uuid.safeParse(channelId).success) return fail("Kanal tidak valid", 404);
    const parsed = body.safeParse(await req.json());
    if (!parsed.success) return fail("Pesan tidak valid");
    const m = await postMessage(user, channelId, parsed.data.body, parsed.data.replyTo, {
      pengumuman: parsed.data.pengumuman,
    });
    return ok({ id: m.id, penerima: m.penerima });
  });
}
