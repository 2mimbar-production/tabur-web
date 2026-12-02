import "server-only";
import { headers } from "next/headers";
import { env } from "./env";

/** Origin aplikasi untuk request saat ini (dipakai mock agar memanggil endpoint yang sama). */
export async function currentOrigin(): Promise<string> {
  try {
    const h = await headers();
    const host = h.get("x-forwarded-host") ?? h.get("host");
    if (host) {
      const proto =
        h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
      return `${proto}://${host}`;
    }
  } catch {
    // di luar konteks request
  }
  return env.appUrl;
}

/** POST ke endpoint milik Tabur sendiri (mis. webhook) — jalur data yang sama dengan sistem sungguhan. */
export async function postToSelf(path: string, body: string, extraHeaders: Record<string, string> = {}) {
  const origin = await currentOrigin();
  const bypass = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
  const res = await fetch(origin + path, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(bypass ? { "x-vercel-protection-bypass": bypass } : {}),
      ...extraHeaders,
    },
    body,
    cache: "no-store",
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`POST ${path} gagal (${res.status}): ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : null;
}
