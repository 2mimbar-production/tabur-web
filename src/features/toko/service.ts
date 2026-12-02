import "server-only";
import { and, asc, desc, eq, sum } from "drizzle-orm";
import { db } from "@/db";
import { preorders, products, type User } from "@/db/schema";
import { track } from "@/lib/analytics";
import { k } from "@/content/kamus";

export async function listProducts() {
  return db.select().from(products).orderBy(asc(products.createdAt));
}

export async function myPreorders(userId: string) {
  return db
    .select({ p: preorders, name: products.name, price: products.price })
    .from(preorders)
    .innerJoin(products, eq(products.id, preorders.productId))
    .where(and(eq(preorders.userId, userId), eq(preorders.status, "dipesan")))
    .orderBy(desc(preorders.createdAt));
}

export async function cartCount(userId: string) {
  const [r] = await db
    .select({ n: sum(preorders.qty) })
    .from(preorders)
    .where(and(eq(preorders.userId, userId), eq(preorders.status, "dipesan")));
  return Number(r?.n ?? 0);
}

export async function preorder(user: User, productId: string, qty: number) {
  const q = Math.max(1, Math.min(20, Math.round(qty)));
  const [p] = await db.select().from(products).where(eq(products.id, productId)).limit(1);
  if (!p || p.status !== "preorder") throw new Error(k.toko.errors.tidakTersedia);
  // TODO(produser): pembayaran pre-order belum ditentukan. Untuk demo hanya dicatat.
  await db.insert(preorders).values({ productId, userId: user.id, qty: q });
  await track("preorder.created", { productId, qty: q }, user.id);
}

export async function cancelPreorder(user: User, preorderId: string) {
  await db
    .update(preorders)
    .set({ status: "dibatalkan" })
    .where(and(eq(preorders.id, preorderId), eq(preorders.userId, user.id)));
}
