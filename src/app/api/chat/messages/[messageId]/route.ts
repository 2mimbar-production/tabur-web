import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { deleteMessage, pinMessage, reportMessage } from "@/features/chat/service";
import { fail, handle, ok, sameOrigin } from "@/lib/http/json";

const body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("delete") }),
  z.object({ action: z.literal("pin"), pinned: z.boolean() }),
  z.object({ action: z.literal("report"), reason: z.string().max(300).default("") }),
]);

export async function POST(req: Request, { params }: { params: Promise<{ messageId: string }> }) {
  return handle(async () => {
    if (!sameOrigin(req)) return fail("Asal permintaan tidak sah", 403);
    const user = await getCurrentUser();
    if (!user) return fail("Belum masuk", 401);
    const { messageId } = await params;
    if (!z.string().uuid().safeParse(messageId).success) return fail("Pesan tidak valid", 404);
    const parsed = body.safeParse(await req.json());
    if (!parsed.success) return fail("Aksi tidak valid");
    const a = parsed.data;
    if (a.action === "delete") await deleteMessage(user, messageId);
    else if (a.action === "pin") await pinMessage(user, messageId, a.pinned);
    else await reportMessage(user, messageId, a.reason);
    return ok();
  });
}
