"use server";

import { revalidatePath } from "next/cache";
import { assertUser } from "@/lib/auth/session";
import { cancelPreorder, preorder } from "./service";

export async function preorderAction(fd: FormData) {
  const user = await assertUser();
  await preorder(user, String(fd.get("productId")), Number(fd.get("qty") ?? 1));
  revalidatePath("/toko");
}

export async function cancelPreorderAction(fd: FormData) {
  const user = await assertUser();
  await cancelPreorder(user, String(fd.get("preorderId")));
  revalidatePath("/toko");
}
