import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { assertStaffAccess, counts, undoCheckin, UndoError } from "@/features/panitia/service";
import { fail, handle, ok, sameOrigin } from "@/lib/http/json";

/** Batalkan check-in: panitia yang sama dalam 5 menit, atau host/owner kapan saja (dicek di service). */
export async function POST(req: Request, { params }: { params: Promise<{ seminar: string }> }) {
  return handle(async () => {
    if (!sameOrigin(req)) return fail("Asal permintaan tidak sah", 403);
    const user = await getCurrentUser();
    if (!user) return fail("Belum masuk", 401);
    const { seminar } = await assertStaffAccess(user, (await params).seminar);
    const parsed = z.object({ ticketId: z.string().uuid() }).safeParse(await req.json().catch(() => null));
    if (!parsed.success) return fail("Data tidak sah");
    try {
      const ticket = await undoCheckin(user, seminar.id, parsed.data.ticketId);
      return ok({ ticket, counts: await counts(seminar.id) });
    } catch (e) {
      if (e instanceof UndoError) return fail(e.message, 403);
      throw e;
    }
  });
}
