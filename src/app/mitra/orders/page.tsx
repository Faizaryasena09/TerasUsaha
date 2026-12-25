import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { countOrdersByStatusForMitra, listOrdersForMitra } from "@/services/order.service";
import { ORDER_STATUSES } from "@/constants/status";
import { OrdersManager } from "./orders-manager";

export const metadata: Metadata = { title: "Pesanan Masuk" };

export default async function MitraOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const user = await requireRole(["mitra"], "/mitra/orders");
  const orders = listOrdersForMitra(user.id, 300);
  const counts = countOrdersByStatusForMitra(user.id);
  const sp = await searchParams;
  const initialStatus = sp.status && (ORDER_STATUSES as readonly string[]).includes(sp.status) ? sp.status : "semua";
  return <OrdersManager orders={orders} counts={counts} initialStatus={initialStatus} />;
}
