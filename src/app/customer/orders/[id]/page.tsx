import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { getMitraPaymentInfo, getOrderDetail } from "@/services/order.service";
import { OrderDetailClient } from "./order-detail-client";

export const metadata: Metadata = { title: "Detail Pesanan" };

export default async function CustomerOrderDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ baru?: string }>;
}) {
  const user = await requireUser("/customer/orders");
  const { id } = await params;
  const order = getOrderDetail(id);
  if (!order) notFound();

  const isOwner = order.userId === user.id;
  const isSellingMitra = user.role === "mitra" && order.mitraId === user.id;
  if (!isOwner && !isSellingMitra && user.role !== "admin") notFound();

  const sp = await searchParams;
  const payment = getMitraPaymentInfo(order.mitraId);

  return (
    <OrderDetailClient
      order={order}
      isOwner={isOwner}
      isSellingMitra={isSellingMitra}
      isAdmin={user.role === "admin"}
      payment={payment}
      justCreated={sp.baru === "1"}
    />
  );
}
