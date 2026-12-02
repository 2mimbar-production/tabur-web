"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { env } from "@/lib/env";
import { thalib } from "@/integrations/thalib";
import { DEMO_ACCOUNTS } from "@/integrations/thalib/demo-accounts";
import { assertCapability, destroySession } from "@/lib/auth/session";
import { track } from "@/lib/analytics";
import { resetDemo } from "@/features/demo/seed";
import { signIn } from "./login";

function safeNext(next: unknown) {
  return typeof next === "string" && next.startsWith("/") && !next.startsWith("//") ? next : "/";
}

/** Login demo (mode demo saja): pilih akun demo per peran. */
export async function demoLogin(formData: FormData) {
  if (!env.demoMode) throw new Error("Mode demo tidak aktif");
  const username = String(formData.get("username") ?? "");
  const acc = DEMO_ACCOUNTS.find((a) => a.username === username);
  if (!acc) throw new Error("Akun demo tidak dikenal");
  // Mock Thālib mengembalikan profil akun demo; di mode real tetap pakai data demo lokal.
  const profile = thalib.kind === "mock" ? await thalib.getProfile(acc.thalibId) : acc;
  await signIn(profile, "demo");
  let next = formData.get("next");
  if (!next) {
    const ref = (await headers()).get("referer");
    try {
      const u = ref ? new URL(ref) : null;
      next = u && !u.pathname.startsWith("/masuk") ? u.pathname + u.search : "/";
    } catch {
      next = "/";
    }
  }
  redirect(safeNext(next));
}

export async function logout() {
  await destroySession();
  redirect("/");
}

/** Reset data demo — hanya owner, hanya di mode demo (SPEC §14). */
export async function resetDemoData() {
  if (!env.demoMode) throw new Error("Mode demo tidak aktif");
  const owner = await assertCapability("system.settings");
  await resetDemo(db as never);
  await track("demo.reset", {}, null);
  void owner;
  await destroySession();
  revalidatePath("/", "layout");
  redirect("/masuk?reset=1");
}
