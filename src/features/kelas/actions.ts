"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { assertCapability, assertUser } from "@/lib/auth/session";
import { getUtm } from "@/lib/utm-server";
import { ClassError, manualOpen, runDueJobs, startCheckout } from "./service";

export type ActionState = { error?: string; ok?: string } | null;

export async function checkoutAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await assertUser();
  let url: string;
  try {
    const r = await startCheckout({
      user,
      slug: String(fd.get("slug")),
      agreeNoRefund: fd.get("agreeNoRefund") === "on",
      agreeAnalitik: fd.get("agreeAnalitik") === "on",
      utm: await getUtm(),
    });
    url = r.redirectUrl;
  } catch (e) {
    if (e instanceof ClassError) return { error: e.message };
    throw e;
  }
  redirect(url);
}

export async function manualOpenAction(fd: FormData) {
  const host = await assertCapability("enrollment.manualOpen");
  await manualOpen(String(fd.get("enrollmentId")), host.id);
  revalidatePath("/host");
}

export async function retryJobsAction() {
  await assertCapability("enrollment.manualOpen");
  await runDueJobs(true);
  revalidatePath("/host");
}
