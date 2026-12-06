import { NextResponse } from "next/server";
import { assertUser } from "@/lib/auth/session";
import { BerkasError, simpanBerkasKarya } from "@/features/kebun/berkas";

/** Unggah berkas karya (Word, txt, PDF). Mengembalikan teks hasil ekstraksi bila ada (keputusan #111). */
export async function POST(req: Request) {
  let user;
  try {
    user = await assertUser();
  } catch {
    return NextResponse.json({ error: "Tidak berhak" }, { status: 403 });
  }
  const fd = await req.formData().catch(() => null);
  const file = fd?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Berkas tidak ada" }, { status: 400 });
  try {
    const r = await simpanBerkasKarya(user, { name: file.name, bytes: Buffer.from(await file.arrayBuffer()) });
    return NextResponse.json(r);
  } catch (e) {
    if (e instanceof BerkasError) return NextResponse.json({ error: e.message }, { status: 422 });
    throw e;
  }
}
