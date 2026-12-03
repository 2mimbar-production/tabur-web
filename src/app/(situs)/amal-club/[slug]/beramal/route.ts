import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { track } from "@/lib/analytics";
import { publicProgram } from "@/features/amal/service";

/**
 * "Beramal Sekarang": catat klik lalu arahkan ke fundraiser Tarahum milik program.
 * Tujuan diambil dari basis data (diinput host), bukan dari parameter, jadi bukan open redirect.
 * TODO(tarahum): parameter atribusi ekosistem (mis. ?ref=tabur) bila Tarahum mendukungnya.
 */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const p = await publicProgram((await params).slug);
  if (!p || p.status !== "tampil") return NextResponse.redirect(new URL("/amal-club", req.url), 303);
  const user = await getCurrentUser();
  await track("amal.fundraiser_opened", { programId: p.id }, user?.id ?? null);
  return NextResponse.redirect(new URL(p.fundraiserUrl, req.url), 303);
}
