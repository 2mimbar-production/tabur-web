import { NextResponse } from "next/server";
import { isCronAuthorized } from "@/lib/cron";
import { jalankanTugasHarian } from "@/features/jobs/harian";

/** Tugas berkala harian; isinya di `src/features/jobs/harian.ts`. */
export async function GET(req: Request) {
  if (!isCronAuthorized(req)) return NextResponse.json({ error: "Tidak berhak" }, { status: 401 });
  const out = await jalankanTugasHarian();
  return NextResponse.json({ ok: true, ...out });
}
