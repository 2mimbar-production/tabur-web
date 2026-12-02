"use server";

import { redirect } from "next/navigation";
import { assertUser } from "@/lib/auth/session";
import { startWakaf } from "./service";

export type AmalState = { error?: string } | null;

export async function wakafAction(_prev: AmalState, fd: FormData): Promise<AmalState> {
  const user = await assertUser();
  const choice = String(fd.get("amount"));
  const amount = choice === "custom" ? Number(fd.get("custom")) : Number(choice);
  let url: string;
  try {
    url = await startWakaf(user, amount);
  } catch (e) {
    return { error: (e as Error).message };
  }
  redirect(url);
}
