import { k } from "@/content/kamus";

/**
 * Tampil seketika saat pindah halaman, selagi server menyiapkan isi.
 * Header, bilah bawah, dan panel chat (layout) tetap di tempat.
 */
export default function Memuat() {
  return (
    <div role="status" aria-live="polite" className="animate-pulse space-y-4">
      <span className="sr-only">{k.app.memuat}</span>
      <div className="h-6 w-32 rounded-full bg-mint" />
      <div className="h-9 w-3/4 max-w-md rounded-2xl bg-mint" />
      <div className="h-4 w-full max-w-xl rounded-full bg-mint/70" />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="h-40 rounded-[24px] border border-line bg-white" />
        <div className="h-40 rounded-[24px] border border-line bg-white" />
      </div>
    </div>
  );
}
