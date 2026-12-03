import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { track } from "@/lib/analytics";
import { exportClass, exportSeminar } from "@/features/owner/ekspor";

/** GET /api/owner/ekspor?jenis=seminar|kelas&id=<uuid> — hanya owner. */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user || !can(user.role, "dashboard.owner")) return NextResponse.json({ error: "Tidak berhak" }, { status: 403 });
  const sp = new URL(req.url).searchParams;
  const jenis = sp.get("jenis");
  const id = sp.get("id") ?? "";
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: "id tidak valid" }, { status: 400 });
  const out = jenis === "seminar" ? await exportSeminar(id) : jenis === "kelas" ? await exportClass(id) : null;
  if (!out) return NextResponse.json({ error: "Tidak ditemukan" }, { status: 404 });
  await track("data.exported", { jenis, id }, user.id);
  return new NextResponse(out.csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${out.filename}"`,
      "cache-control": "no-store",
    },
  });
}
