import { redirect } from "next/navigation";

/** URL "finish" Midtrans Snap: /bayar/hasil?order_id=... → /bayar/hasil/[orderId] */
export default async function SnapFinish({ searchParams }: { searchParams: Promise<{ order_id?: string }> }) {
  const { order_id } = await searchParams;
  redirect(order_id ? `/bayar/hasil/${encodeURIComponent(order_id)}` : "/");
}
