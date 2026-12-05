import { NextResponse } from "next/server";
import { assertCapability } from "@/lib/auth/session";
import { AcaraError, simpanGambar } from "@/features/host/acara";

/** Unggah gambar laman acara (host/owner). Gambar sudah diperkecil di peramban. */
export async function POST(req: Request) {
  let host;
  try {
    host = await assertCapability("content.manage");
  } catch {
    return NextResponse.json({ error: "Tidak berhak" }, { status: 403 });
  }
  const fd = await req.formData().catch(() => null);
  const file = fd?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Berkas tidak ada" }, { status: 400 });
  try {
    const id = await simpanGambar(host, {
      type: file.type,
      size: file.size,
      bytes: Buffer.from(await file.arrayBuffer()),
    });
    return NextResponse.json({ id, url: `/api/gambar/${id}` });
  } catch (e) {
    if (e instanceof AcaraError) return NextResponse.json({ error: e.message }, { status: 422 });
    throw e;
  }
}
