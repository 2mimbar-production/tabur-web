import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { assertStaffAccess, counts, processScan } from "@/features/panitia/service";
import { fail, handle, ok, sameOrigin } from "@/lib/http/json";

const scanSchema = z.object({
  scanId: z.string().min(1).max(80),
  code: z.string().max(64).optional(),
  ticketId: z.string().uuid().optional(),
  scannedAt: z.union([z.string(), z.number()]).optional(),
});
const bodySchema = z.object({ scans: z.array(scanSchema).min(1).max(200) });

/** Kirim satu atau beberapa pindaian (antrean offline). Idempoten per scanId. */
export async function POST(req: Request, { params }: { params: Promise<{ seminar: string }> }) {
  return handle(async () => {
    if (!sameOrigin(req)) return fail("Asal permintaan tidak sah", 403);
    const user = await getCurrentUser();
    if (!user) return fail("Belum masuk", 401);
    const { seminar } = await assertStaffAccess(user, (await params).seminar);
    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return fail("Data pindaian tidak sah");
    // Urutkan dari pindaian paling awal agar yang tercatat adalah yang pertama.
    const scans = [...parsed.data.scans].sort(
      (a, b) => new Date(a.scannedAt ?? 0).getTime() - new Date(b.scannedAt ?? 0).getTime(),
    );
    const results = [];
    for (const s of scans) results.push(await processScan(user, seminar.id, s));
    return ok({ results, counts: await counts(seminar.id) });
  });
}
