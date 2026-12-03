import { NextResponse } from "next/server";
import { publicProgram, publicPrograms, toView } from "@/features/amal/service";

export const dynamic = "force-dynamic";

/** Progres program Amal Club untuk polling halaman (data publik, tanpa identitas donatur). */
export async function GET(req: Request) {
  const slug = new URL(req.url).searchParams.get("slug");
  const programs = slug ? [await publicProgram(slug)].filter((p) => p !== null).map(toView) : await publicPrograms();
  return NextResponse.json({ programs }, { headers: { "cache-control": "no-store" } });
}
