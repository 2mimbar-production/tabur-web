import { notFound } from "next/navigation";
import { env } from "@/lib/env";

/** Tiruan Kursi Hikmah: tanpa navigasi Tabur, warna ilustratif #0f2a36 (SPEC §5). */
export default function KhLayout({ children }: { children: React.ReactNode }) {
  if (!env.demoMode) notFound();
  return <div className="min-h-dvh bg-[#eef2f4] text-ink">{children}</div>;
}
