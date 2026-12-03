"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertCapability } from "@/lib/auth/session";
import { track } from "@/lib/analytics";
import { AmalError, saveProgram } from "./service";

export type AmalHostState = { ok?: string; error?: string } | null;

/** Host menyimpan program wakaf (data program + link & ID fundraiser Tarahum). */
export async function saveProgramAction(_p: AmalHostState, fd: FormData): Promise<AmalHostState> {
  const host = await assertCapability("content.manage");
  const status = z.enum(["draf", "tampil", "selesai"]).safeParse(fd.get("status"));
  if (!status.success) return { error: "Status tidak dikenal." };
  try {
    const id = await saveProgram({
      id: String(fd.get("id") ?? "") || undefined,
      title: String(fd.get("title") ?? ""),
      description: String(fd.get("description") ?? ""),
      target: Number(String(fd.get("target") ?? "").replace(/\./g, "")),
      fundraiserUrl: String(fd.get("fundraiserUrl") ?? ""),
      tarahumFundraiserId: String(fd.get("tarahumFundraiserId") ?? ""),
      milestones: String(fd.get("milestones") ?? ""),
      status: status.data,
      sortOrder: Number(fd.get("sortOrder") ?? 0),
    });
    await track("amal.program_saved", { programId: id, status: status.data }, host.id);
  } catch (e) {
    if (e instanceof AmalError) return { error: e.message };
    throw e;
  }
  revalidatePath("/", "layout");
  return { ok: "ok" };
}
