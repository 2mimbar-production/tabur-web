import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users, type User } from "@/db/schema";
import { sessionKey } from "@/lib/env";
import { can, ForbiddenError, type Capability } from "./permissions";

export const SESSION_COOKIE = "tabur_sesi";
const MAX_AGE = 60 * 60 * 24 * 30;

export async function createSession(userId: string, opts: { embed?: boolean } = {}) {
  const token = await new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(sessionKey());
  const jar = await cookies();
  const secure = process.env.NODE_ENV === "production";
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure,
    // SameSite=None diperlukan agar /embed/chat bisa membaca sesi di iframe Kursi Hikmah.
    // TODO(kursi-hikmah): pastikan pola embed (iframe vs SSO token) bersama tim KH.
    sameSite: secure && opts.embed !== false ? "none" : "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function destroySession() {
  (await cookies()).delete(SESSION_COOKIE);
}

export async function readSessionUserId(token: string | undefined): Promise<string | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, sessionKey());
    return typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}

/** Pengguna yang sedang masuk, atau null. */
// cache(): layout dan halaman dalam satu request berbagi satu query pengguna.
export const getCurrentUser = cache(async function getCurrentUser(): Promise<User | null> {
  const jar = await cookies();
  const id = await readSessionUserId(jar.get(SESSION_COOKIE)?.value);
  if (!id) return null;
  const [u] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return u ?? null;
});

/** Untuk halaman: alihkan ke /masuk bila belum masuk. */
export async function requireUser(next?: string): Promise<User> {
  const u = await getCurrentUser();
  if (!u) redirect(`/masuk${next ? `?lanjut=${encodeURIComponent(next)}` : ""}`);
  return u;
}

/** Untuk halaman: pastikan punya kemampuan tertentu, bila tidak tampilkan 403. */
export async function requireCapability(cap: Capability | Capability[], next?: string): Promise<User> {
  const u = await requireUser(next);
  const caps = Array.isArray(cap) ? cap : [cap];
  if (!caps.some((c) => can(u.role, c))) redirect("/akses-ditolak");
  return u;
}

/** Untuk server action / route handler: lempar error bila tidak berhak. */
export async function assertUser(): Promise<User> {
  const u = await getCurrentUser();
  if (!u) throw new ForbiddenError("Silakan masuk terlebih dahulu.");
  return u;
}

export async function assertCapability(cap: Capability | Capability[]): Promise<User> {
  const u = await assertUser();
  const caps = Array.isArray(cap) ? cap : [cap];
  if (!caps.some((c) => can(u.role, c))) throw new ForbiddenError();
  return u;
}
