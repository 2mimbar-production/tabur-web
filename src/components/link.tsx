import NextLink from "next/link";
import type { ComponentProps } from "react";

/**
 * Link tanpa prefetch otomatis (bisa dinyalakan per tautan dengan `prefetch`).
 * Hampir semua halaman Tabur dinamis per pengguna; prefetch bawaan me-render layout
 * (±7 query DB) untuk setiap tautan yang terlihat, dan setelah server action yang
 * memanggil revalidatePath semuanya di-prefetch ulang sekaligus. Di Vercel itu berarti
 * puluhan fungsi serverless berebut koneksi DB → situs terasa lag (lihat docs/keputusan.md #71).
 * Respons klik tetap cepat karena `loading.tsx` tampil seketika.
 */
export default function Link({ prefetch = false, ...p }: ComponentProps<typeof NextLink>) {
  return <NextLink prefetch={prefetch} {...p} />;
}
