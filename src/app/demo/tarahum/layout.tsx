import { notFound } from "next/navigation";
import { env } from "@/lib/env";

/** Tiruan fundraiser Tarahum (hanya mode demo), tanpa navigasi Tabur. */
export default function TarahumDemoLayout({ children }: { children: React.ReactNode }) {
  if (!env.demoMode) notFound();
  return <div className="min-h-dvh bg-[#f3f1ea] px-4 py-8 text-ink">{children}</div>;
}
