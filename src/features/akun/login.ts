import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users, type Role, type User } from "@/db/schema";
import type { ThalibProfile } from "@/integrations/thalib";
import { DEMO_ACCOUNTS } from "@/integrations/thalib/demo-accounts";
import { createSession } from "@/lib/auth/session";
import { track } from "@/lib/analytics";

function baseUsername(p: ThalibProfile) {
  const fromEmail = p.email.split("@")[0] ?? "";
  return (
    (fromEmail || p.name)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 24) || "petani"
  );
}

/**
 * Masuk dengan profil Thālib: Tabur menyimpan salinan profil + thalib_id (SPEC §2).
 * Profil selalu diperbarui dari Thālib (baca saja di Tabur).
 */
export async function upsertUserFromProfile(p: ThalibProfile): Promise<User> {
  const [existing] = await db.select().from(users).where(eq(users.thalibId, p.thalibId)).limit(1);
  const profile = {
    name: p.name,
    email: p.email,
    phone: p.phone ?? null,
    gender: p.gender ?? null,
    birthDate: p.birthDate ?? null,
    city: p.city ?? null,
  };
  if (existing) {
    const [u] = await db.update(users).set(profile).where(eq(users.id, existing.id)).returning();
    return u!;
  }
  const demo = DEMO_ACCOUNTS.find((a) => a.thalibId === p.thalibId);
  let username = demo?.username ?? baseUsername(p);
  for (let i = 2; ; i++) {
    const [clash] = await db.select({ id: users.id }).from(users).where(eq(users.username, username)).limit(1);
    if (!clash) break;
    username = `${baseUsername(p)}-${i}`;
  }
  const role: Role = demo?.role ?? "petani";
  const [u] = await db
    .insert(users)
    .values({ thalibId: p.thalibId, username, role, isDemo: !!demo, ...profile })
    .returning();
  return u!;
}

export async function signIn(p: ThalibProfile, via: "demo" | "thalib") {
  const u = await upsertUserFromProfile(p);
  await createSession(u.id);
  await track("user.signed_in", { via, role: u.role }, u.id);
  return u;
}
