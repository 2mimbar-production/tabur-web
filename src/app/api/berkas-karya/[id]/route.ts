import { getCurrentUser } from "@/lib/auth/session";
import { bacaBerkas } from "@/features/kebun/berkas";

/** Unduh berkas asli karya. Selalu sebagai lampiran (tidak ditayangkan di peramban). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response("Tidak berhak", { status: 403 });
  const f = await bacaBerkas(user, (await params).id);
  if (!f) return new Response("Tidak ditemukan", { status: 404 });
  return new Response(new Uint8Array(f.data), {
    headers: {
      "Content-Type": f.mime,
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(f.name)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
