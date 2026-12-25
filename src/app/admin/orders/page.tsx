import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { listAllOrders } from "@/services/order.service";
import { ORDER_STATUSES } from "@/constants/status";
import { OrdersAdminClient } from "./orders-client";

export const metadata: Metadata = { title: "Kelola Pesanan" };

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string }>;
}) {
  await requireRole(["admin"], "/admin/orders");
  const sp = await searchParams;
  const status = sp.status && (ORDER_STATUSES as readonly string[]).includes(sp.status) ? sp.status : "semua";
  const q = (sp.q ?? "").trim();
  const orders = listAllOrders({ status: status === "semua" ? undefined : status, q: q || undefined, limit: 300 }).map((o) => ({
    id: o.id,
    orderNumber: o.orderNumber,
    storeName: o.storeName,
    userName: o.userName,
    userPhone: o.userPhone,
    buyerEmail: o.buyerEmail ?? "",
    deliveryAddress: o.deliveryAddress,
    subtotal: o.subtotal,
    discount: o.discount,
    pointsUsed: o.pointsUsed,
    totalPrice: o.totalPrice,
    status: o.status,
    paymentMethod: o.paymentMethod,
    paymentProofUrl: o.paymentProofUrl,
    paymentVerified: o.paymentVerified,
    pointsAwarded: o.pointsAwarded,
    adminFeeTotal: o.adminFeeTotal,
    note: o.note,
    createdAt: o.createdAt,
    expiresAt: o.expiresAt,
    items: o.items.map((i) => ({ id: i.id, name: i.name, price: i.price, qty: i.qty })),
  }));

  return <OrdersAdminClient orders={orders} initialStatus={status} initialQuery={q} />;
}
