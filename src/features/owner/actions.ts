"use server";

import { revalidatePath } from "next/cache";
import { assertCapability } from "@/lib/auth/session";
import { ROLES } from "@/lib/auth/permissions";
import type { Role } from "@/db/schema";
import { KH_MOCK_FAIL_SETTING } from "@/integrations/kursi-hikmah/mock";
import { setRole, setSetting } from "./admin";

export async function setRoleAction(_p: { ok?: string; error?: string } | null, fd: FormData) {
  const owner = await assertCapability("roles.manage");
  const role = String(fd.get("role")) as Role;
  if (!ROLES.includes(role)) return { error: "Peran tidak dikenal" };
  try {
    await setRole(owner, String(fd.get("userId")), role);
  } catch (e) {
    return { error: (e as Error).message };
  }
  revalidatePath("/owner");
  return { ok: "ok" };
}

export async function toggleKhFailAction(fd: FormData) {
  await assertCapability("system.settings");
  await setSetting(KH_MOCK_FAIL_SETTING, fd.get("value") === "1");
  revalidatePath("/owner");
}
