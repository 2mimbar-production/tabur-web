import { NextResponse } from "next/server";
import { isCronAuthorized } from "@/lib/cron";
import { runDueJobs } from "@/features/kelas/service";

/** Jalankan antrean coba ulang (mis. openEnrollment ke Kursi Hikmah). */
export async function GET(req: Request) {
  if (!isCronAuthorized(req)) return NextResponse.json({ error: "Tidak berhak" }, { status: 401 });
  const results = await runDueJobs();
  return NextResponse.json({ ok: true, results });
}
