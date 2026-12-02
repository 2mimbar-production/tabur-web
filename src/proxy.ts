import { NextResponse, type NextRequest } from "next/server";
import { UTM_COOKIE, UTM_KEYS } from "@/lib/utm";

/**
 * Menyimpan parameter utm_* dari kunjungan PERTAMA ke cookie (SPEC §8).
 * Pemeriksaan hak akses tidak dilakukan di sini, tetapi di server
 * (halaman, server action, route handler).
 */
export function proxy(req: NextRequest) {
  const res = NextResponse.next();
  if (!req.cookies.get(UTM_COOKIE)) {
    const utm: Record<string, string> = {};
    for (const k of UTM_KEYS) {
      const v = req.nextUrl.searchParams.get(k);
      if (v) utm[k] = v.slice(0, 100);
    }
    if (Object.keys(utm).length) {
      res.cookies.set(UTM_COOKIE, encodeURIComponent(JSON.stringify(utm)), {
        path: "/",
        maxAge: 60 * 60 * 24 * 90,
        sameSite: "lax",
      });
    }
  }
  return res;
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|sw.js|manifest.webmanifest|icons|logo-tabur.png).*)"],
};
