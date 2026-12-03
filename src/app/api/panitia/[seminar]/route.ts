import { getCurrentUser } from "@/lib/auth/session";
import { assertStaffAccess, counts, roster } from "@/features/panitia/service";
import { fail, handle, ok } from "@/lib/http/json";

export const dynamic = "force-dynamic";

/**
 * Daftar tiket + penghitung untuk laman panitia (SPEC §6.1a).
 * `?since=<ISO>` → hanya tiket yang berubah sejak waktu itu (polling ringan dari semua HP panitia).
 */
export async function GET(req: Request, { params }: { params: Promise<{ seminar: string }> }) {
  return handle(async () => {
    const user = await getCurrentUser();
    if (!user) return fail("Belum masuk", 401);
    const { seminar, isHost } = await assertStaffAccess(user, (await params).seminar);
    const sinceRaw = new URL(req.url).searchParams.get("since");
    const since = sinceRaw ? new Date(sinceRaw) : undefined;
    const serverTime = new Date();
    const [tickets, c] = await Promise.all([
      roster(seminar.id, since && !Number.isNaN(since.getTime()) ? since : undefined),
      counts(seminar.id),
    ]);
    return ok(
      {
        seminar: { id: seminar.id, slug: seminar.slug, title: seminar.title, status: seminar.status },
        me: { id: user.id, isHost },
        counts: c,
        tickets,
        full: !since,
        serverTime: serverTime.toISOString(),
      },
      { headers: { "cache-control": "no-store" } },
    );
  });
}
