import { NextResponse, type NextRequest } from "next/server";
import { getActionUser } from "@/lib/auth/session";
import { toCsv } from "@/lib/csv";
import { formatDateTime } from "@/lib/format";
import { PAYMENT_METHOD_LABEL, ORDER_STATUS_LABEL, TOPUP_STATUS_LABEL } from "@/constants/status";
import { listAllOrders, listOrdersForMitra } from "@/services/order.service";
import { listTopupsForUser } from "@/services/wallet.service";

export const dynamic = "force-dynamic";

/**
 * Ekspor CSV dengan cakupan ditentukan server:
 * - mitra: hanya pesanan miliknya sendiri
 * - admin: seluruh pesanan, atau top-up (type=topups)
 * - pelanggan: riwayat pesanan/top-up miliknya sendiri
 */
export async function GET(request: NextRequest) {
  const user = await getActionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Silakan masuk terlebih dahulu." }, { status: 401 });

  const sp = request.nextUrl.searchParams;
  const type = sp.get("type") || "orders";
  const scope = sp.get("scope") || (user.role === "admin" ? "admin" : user.role === "mitra" ? "mitra" : "self");
  const status = sp.get("status") || undefined;
  const q = sp.get("q") || undefined;
  const now = new Date();
  const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;

  let csv = "";
  let filename = `terasusaha-${type}-${stamp}.csv`;

  if (type === "topups") {
    const headers = ["ID Top Up", "Pengguna", "Email", "Nominal", "Status", "Dibuat", "Kedaluwarsa", "Catatan Admin"];
    if (scope === "admin" && user.role === "admin") {
      const { listTopupsForAdmin } = await import("@/services/wallet.service");
      const rows = listTopupsForAdmin(status).map((t) => [
        t.id,
        t.userName,
        t.userEmail,
        t.amount,
        TOPUP_STATUS_LABEL[t.status],
        formatDateTime(t.createdAt),
        formatDateTime(t.expiresAt),
        t.adminNote ?? "",
      ]);
      csv = toCsv(headers, rows);
      filename = `terasusaha-topups-${stamp}.csv`;
    } else {
      const rows = listTopupsForUser(user.id).map((t) => [
        t.id,
        user.name,
        user.email,
        t.amount,
        TOPUP_STATUS_LABEL[t.status],
        formatDateTime(t.createdAt),
        formatDateTime(t.expiresAt),
        t.adminNote ?? "",
      ]);
      csv = toCsv(headers.slice(1), rows.map((r) => r.slice(1)));
      filename = `terasusaha-topups-saya-${stamp}.csv`;
    }
  } else {
    let orders;
    if (scope === "admin" && user.role === "admin") {
      orders = listAllOrders({ status, q });
    } else if (scope === "mitra" && user.role === "mitra") {
      orders = listOrdersForMitra(user.id);
    } else {
      const { listOrdersForUser } = await import("@/services/order.service");
      orders = listOrdersForUser(user.id);
    }
    const headers = [
      "Nomor Pesanan",
      "Tanggal",
      "Pembeli",
      "No HP",
      "Toko",
      "Item",
      "Subtotal",
      "Diskon",
      "Poin Dipakai",
      "Total",
      "Biaya Admin",
      "Metode Bayar",
      "Status",
      "Alamat",
    ];
    const rows = orders.map((o) => [
      o.orderNumber,
      formatDateTime(o.createdAt),
      o.userName,
      o.userPhone,
      o.storeName,
      o.items.map((it) => `${it.name} x${it.qty}`).join("; "),
      o.subtotal,
      o.discount,
      o.pointsUsed,
      o.totalPrice,
      o.adminFeeTotal,
      PAYMENT_METHOD_LABEL[o.paymentMethod],
      ORDER_STATUS_LABEL[o.status],
      o.deliveryAddress,
    ]);
    csv = toCsv(headers, rows);
    filename = `terasusaha-orders-${scope}-${stamp}.csv`;
  }

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
