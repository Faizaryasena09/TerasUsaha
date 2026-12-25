import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { listOrdersForUser } from "@/services/order.service";
import { OrdersClient } from "./orders-client";

export const metadata: Metadata = { title: "Pesanan Saya" };

export default async function CustomerOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ baru?: string }>;
}) {
  const user = await requireUser("/customer/orders");
  const orders = listOrdersForUser(user.id);
  const sp = await searchParams;
  return <OrdersClient orders={orders} justCreated={sp.baru === "1"} />;
}
