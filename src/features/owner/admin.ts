import "server-only";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { appSettings, users, type Role, type User } from "@/db/schema";
import { track } from "@/lib/analytics";
import { ROLES } from "@/lib/auth/permissions";
import { k } from "@/content/kamus";
import { kelompokAktifMentor } from "@/features/host/kelompok";

export async function listUsers() {
  return db.select().from(users).orderBy(asc(users.role), asc(users.name));
}

export async function setRole(owner: User, userId: string, role: Role) {
  if (!ROLES.includes(role)) throw new Error("Peran tidak dikenal");
  if (userId === owner.id && role !== "owner") throw new Error("Owner tidak bisa menurunkan perannya sendiri.");
  const [u] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!u) throw new Error("Akun tidak ditemukan.");
  // Mentor yang masih memegang kelompok aktif perlu pengganti dulu, supaya kelompoknya tidak yatim (evaluasi C2).
  if (u.role === "mentor" && role !== "mentor") {
    const aktif = await kelompokAktifMentor(u.id);
    if (aktif.length)
      throw new Error(k.owner.masihMentor(u.name, aktif.map((g) => `${g.name} (${g.kelas})`).join(", ")));
  }
  await db.update(users).set({ role }).where(eq(users.id, userId));
  await track("user.role_changed", { userId, role }, owner.id);
}

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const [s] = await db.select().from(appSettings).where(eq(appSettings.key, key)).limit(1);
  return (s?.value as T) ?? fallback;
}

export async function setSetting(key: string, value: unknown) {
  await db
    .insert(appSettings)
    .values({ key, value: value as object })
    .onConflictDoUpdate({ target: appSettings.key, set: { value: value as object } });
}
