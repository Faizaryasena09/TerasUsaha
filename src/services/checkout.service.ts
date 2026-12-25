import { randomUUID } from "node:crypto";
import { transaction } from "@/lib/db/connection";
import { AppError } from "@/lib/errors";
import { BUSINESS, POINT_RULES } from "@/config/business";
import type { OrderStatus } from "@/constants/status";
import type { PaymentMethod } from "@/types/models";
import {
  allocateDiscount,
  allocateRedeemBlocks,
  computeCheckoutTotals,
  groupLinesByStore,
  type PricedLine,
} from "@/lib/business/pricing";
import { addPoints, addWallet, getOne, writeAudit } from "./ledger.service";
import { generateOrderNumber, newId } from "@/lib/utils";

export interface CheckoutInput {
  items: { productId: string; qty: number }[];
  redeemBlocks?: number;
  paymentMethod: PaymentMethod;
  proofUrl?: string | null;
  note?: string | null;
}

export interface CheckoutResult {
  orders: { id: string; orderNumber: string; storeName: string; totalPrice: number; status: string }[];
  totals: { subtotal: number; discount: number; total: number; pointsUsed: number };
}

type ProductRow = {
  id: string;
  mitraId: string;
  name: string;
  price: number;
  stock: number;
  status: string;
  removedAt: string | null;
  storeName: string | null;
  storeIsClosed: number;
  storeStatus: string;
  storeDeletedAt: string | null;
};

/**
 * Checkout atomik multi-toko.
 *
 * Seluruh langkah berada dalam satu transaksi BEGIN IMMEDIATE:
 * validasi produk/stok/toko -> hitung total & redeem -> potong stok dengan guard
 * `WHERE stock >= qty` -> buat order per toko -> ledger saldo/poin -> kosongkan keranjang.
 * Bila satu langkah gagal, seluruh perubahan di-rollback (tidak ada stok/poin terpotong sebagian).
 */
export function checkout(userId: string, input: CheckoutInput): CheckoutResult {
  if (!Array.isArray(input.items) || input.items.length === 0) {
    throw new AppError("EMPTY_CART", "Keranjang masih kosong.");
  }
  if (input.paymentMethod !== "saldo" && input.paymentMethod !== "transfer") {
    throw new AppError("INVALID_PAYMENT", "Metode pembayaran tidak dikenal.");
  }
  const proofUrl = input.proofUrl?.trim() || null;
  if (proofUrl && (proofUrl.length > 500 || !(proofUrl.startsWith("/") || proofUrl.startsWith("https://")))) {
    throw new AppError("INVALID_PROOF", "Bukti pembayaran tidak valid.");
  }
  const note = input.note?.trim().slice(0, 300) || null;

  // Gabungkan item duplikat & batasi jumlah.
  const merged = new Map<string, number>();
  for (const item of input.items) {
    const id = String(item.productId ?? "");
    const qty = Math.floor(Number(item.qty) || 0);
    if (!id || qty <= 0) throw new AppError("INVALID_ITEM", "Item keranjang tidak valid.");
    merged.set(id, (merged.get(id) ?? 0) + qty);
  }
  for (const qty of merged.values()) {
    if (qty > BUSINESS.maxQtyPerItem) {
      throw new AppError("QTY_LIMIT", `Maksimal ${BUSINESS.maxQtyPerItem} porsi per item.`);
    }
  }

  return transaction((db) => {
    const now = new Date();
    const nowIso = now.toISOString();
    const buyer = getOne<{ id: string; name: string; phone: string; address: string; points: number; status: string }>(
      db,
      "SELECT id, name, phone, address, points, status FROM users WHERE id = ?",
      userId,
    );
    if (!buyer || buyer.status !== "active") throw new AppError("USER_NOT_FOUND", "Akun tidak aktif.", 404);

    const lines: PricedLine[] = [];
    for (const [productId, qty] of merged) {
      const p = getOne<ProductRow>(
        db,
        `SELECT p.id, p.mitraId, p.name, p.price, p.stock, p.status, p.removedAt,
                u.storeName, u.isClosed AS storeIsClosed, u.status AS storeStatus, u.deletedAt AS storeDeletedAt
         FROM products p JOIN users u ON u.id = p.mitraId WHERE p.id = ?`,
        productId,
      );
      if (!p || p.removedAt || p.status === "Nonaktif") {
        throw new AppError("PRODUCT_UNAVAILABLE", "Ada produk di keranjang yang sudah tidak dijual. Hapus produk tersebut lalu coba lagi.");
      }
      if (p.storeStatus !== "active" || p.storeDeletedAt) {
        throw new AppError("STORE_UNAVAILABLE", `Toko ${p.storeName ?? "mitra"} sedang tidak aktif.`);
      }
      if (p.storeIsClosed) {
        throw new AppError("STORE_CLOSED", `Toko ${p.storeName ?? "mitra"} sedang tutup. Hapus produknya atau coba lagi nanti.`);
      }
      if (p.status !== "Tersedia" || p.stock <= 0) {
        throw new AppError("OUT_OF_STOCK", `Stok "${p.name}" sedang habis.`);
      }
      if (p.stock < qty) {
        throw new AppError("INSUFFICIENT_STOCK", `Stok "${p.name}" tersisa ${p.stock}, tidak cukup untuk ${qty} porsi.`);
      }
      lines.push({
        productId: p.id,
        name: p.name,
        price: p.price,
        qty,
        mitraId: p.mitraId,
        storeName: p.storeName ?? "Toko Mitra",
      });
    }

    const totals = computeCheckoutTotals(lines, Math.floor(Number(input.redeemBlocks) || 0), buyer.points);
    const groups = groupLinesByStore(lines);
    const subtotals = groups.map((g) => g.subtotal);
    const discounts = allocateDiscount(subtotals, totals.discount);
    const blockAlloc = allocateRedeemBlocks(subtotals, totals.usedBlocks);

    // Potong stok dengan guard atomik. Bila salah satu gagal -> rollback seluruh transaksi.
    for (const line of lines) {
      const result = db
        .prepare(
          `UPDATE products SET stock = stock - ?, status = CASE WHEN stock - ? <= 0 THEN 'Habis' ELSE 'Tersedia' END,
                  updatedAt = ? WHERE id = ? AND stock >= ? AND status = 'Tersedia' AND removedAt IS NULL`,
        )
        .run(line.qty, line.qty, nowIso, line.productId, line.qty);
      if (Number(result.changes) !== 1) {
        throw new AppError("INSUFFICIENT_STOCK", `Stok "${line.name}" berubah saat checkout. Silakan coba lagi.`);
      }
    }

    const created: CheckoutResult["orders"] = [];

    for (let i = 0; i < groups.length; i += 1) {
      const group = groups[i];
      const discount = discounts[i];
      const blocks = blockAlloc[i];
      const pointsUsed = blocks * POINT_RULES.redeemBlockPoints;
      const totalPrice = Math.max(0, group.subtotal - discount);
      const orderId = newId("ord");
      let orderNumber = generateOrderNumber(now);
      let guard = 0;
      while (getOne(db, "SELECT id FROM orders WHERE orderNumber = ?", orderNumber) && guard < 8) {
        orderNumber = generateOrderNumber(now);
        guard += 1;
      }
      if (guard >= 8) orderNumber = `${orderNumber}-${randomUUID().slice(0, 4).toUpperCase()}`;

      const status: OrderStatus =
        input.paymentMethod === "saldo" ? "diproses" : proofUrl ? "menunggu_verifikasi" : "menunggu_pembayaran";
      const expiresAt =
        input.paymentMethod === "transfer"
          ? new Date(now.getTime() + BUSINESS.orderExpiryMinutes * 60_000).toISOString()
          : null;

      db.prepare(
        `INSERT INTO orders (id, orderNumber, userId, mitraId, storeName, userName, userPhone, deliveryType, deliveryAddress,
           subtotal, discount, pointsUsed, totalPrice, status, paymentMethod, paymentProofUrl, paymentVerified,
           paymentVerifiedAt, pointsAwarded, adminFeeTotal, note, createdAt, updatedAt, expiresAt, paidAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'Diantarkan', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?, ?, ?)`,
      ).run(
        orderId,
        orderNumber,
        userId,
        group.mitraId,
        group.storeName,
        buyer.name,
        buyer.phone,
        buyer.address,
        group.subtotal,
        discount,
        pointsUsed,
        totalPrice,
        status,
        input.paymentMethod,
        input.paymentMethod === "saldo" ? "[Dibayar via Saldo TerasUsaha]" : proofUrl,
        input.paymentMethod === "saldo" ? 1 : 0,
        input.paymentMethod === "saldo" ? nowIso : null,
        note,
        nowIso,
        nowIso,
        expiresAt,
        input.paymentMethod === "saldo" ? nowIso : null,
      );

      for (const item of group.items) {
        db.prepare(
          "INSERT INTO order_items (id, orderId, productId, name, price, qty) VALUES (?, ?, ?, ?, ?, ?)",
        ).run(newId("oit"), orderId, item.productId, item.name, item.price, item.qty);
      }

      const portions = group.items.reduce((sum, it) => sum + it.qty, 0);
      const addEvent = (action: string, to: string | null, noteText: string) => {
        db.prepare(
          `INSERT INTO order_events (id, orderId, actorId, actorName, actorRole, action, fromStatus, toStatus, note, createdAt)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ).run(newId("oev"), orderId, userId, buyer.name, "customer", action, null, to, noteText, nowIso);
      };
      addEvent(
        "order_dibuat",
        status,
        `Pesanan ${orderNumber} dibuat (${portions} porsi)${input.paymentMethod === "saldo" ? " - dibayar dengan saldo" : ""}`,
      );
      if (input.paymentMethod === "saldo") {
        addEvent("pembayaran_saldo", status, "Pembayaran saldo berhasil, pesanan langsung diproses");
        addWallet(db, {
          userId,
          type: "pembayaran",
          amount: -totalPrice,
          referenceType: "order",
          referenceId: orderId,
          note: `Pembayaran pesanan ${orderNumber}`,
          createdAt: nowIso,
        });
      } else if (proofUrl) {
        addEvent("bukti_diunggah", "menunggu_verifikasi", "Bukti pembayaran diunggah saat checkout");
      }

      created.push({
        id: orderId,
        orderNumber,
        storeName: group.storeName,
        totalPrice,
        status,
      });
    }

    if (totals.pointsUsed > 0) {
      addPoints(db, {
        userId,
        type: "redeem_diskon",
        amount: -totals.pointsUsed,
        referenceType: "checkout",
        referenceId: created.map((o) => o.id).join(","),
        note: `Tukar ${totals.pointsUsed} poin untuk diskon ${totals.discount}`,
        createdAt: nowIso,
      });
    }

    db.prepare("DELETE FROM cart_items WHERE userId = ?").run(userId);

    writeAudit(db, {
      actorId: userId,
      actorName: buyer.name,
      action: "checkout",
      targetType: "order",
      targetId: created.map((o) => o.id).join(","),
      detail: `${created.length} pesanan, total ${totals.total}, metode ${input.paymentMethod}`,
      createdAt: nowIso,
    });

    return {
      orders: created,
      totals: {
        subtotal: totals.subtotal,
        discount: totals.discount,
        total: totals.total,
        pointsUsed: totals.pointsUsed,
      },
    };
  });
}
