import { ambilGambar } from "@/features/host/acara";

/** Gambar laman acara. Isi gambar tidak pernah berubah untuk id yang sama, jadi boleh disimpan lama. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const g = await ambilGambar((await params).id);
  if (!g) return new Response("Tidak ditemukan", { status: 404 });
  return new Response(new Uint8Array(g.data), {
    headers: {
      "Content-Type": g.mime,
      "Content-Length": String(g.bytes),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
