import { NextResponse } from "next/server";
import { ForbiddenError } from "@/lib/auth/permissions";

export function ok(data: unknown = { ok: true }, init?: ResponseInit) {
  return NextResponse.json(data, init);
}

export function fail(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

/** Bungkus handler: ForbiddenError → 403, Error lain dengan pesan → 400. */
export async function handle(fn: () => Promise<Response>) {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof ForbiddenError) return fail(e.message, 403);
    const msg = e instanceof Error ? e.message : "Terjadi kesalahan";
    console.error("[api]", e);
    return fail(msg, 400);
  }
}

/**
 * Perlindungan CSRF untuk route handler yang mengubah data. Cookie sesi memakai
 * SameSite=None (agar /embed/chat bekerja di iframe Kursi Hikmah), jadi asal
 * permintaan harus situs ini sendiri atau origin embed yang diizinkan.
 */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return req.headers.get("sec-fetch-site") !== "cross-site";
  try {
    const o = new URL(origin);
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
    if (o.host === host) return true;
    const kh = process.env.KH_EMBED_ORIGIN;
    return !!kh && origin === kh;
  } catch {
    return false;
  }
}
