import { getDb, transaction } from "@/lib/db/connection";
import { AppError } from "@/lib/errors";
import { getEffectivePlan } from "@/config/business";
import { getAll, getOne } from "./ledger.service";
import type { CartLine } from "@/types/models";

export interface CartItemView {
  productId: string;
  name: string;
  price: number;
  image: string;
  storeId: string;
  storeName: string;
  stock: number;
  qty: number;
  storeOpen: boolean;
  available: boolean;
  storeVisible: boolean;
}

type CartRow = {
  productId: string;
  name: string;
  price: number;
  imageUrl: string;
  mitraId: string;
  storeName: string | null;
  stock: number;
  status: string;
  isClosed: number;
  qty: number;
  isPlus: number;
  isGo: number;
  plusExpiresAt: string | null;
  goExpiresAt: string | null;
  removedAt: string | null;
};

export function getCartItemViews(userId: string): CartItemView[] {
  const db = getDb();
  const now = new Date();
  const rows = getAll<CartRow>(
    db,
    `SELECT ci.productId, ci.qty, p.name, p.price, p.imageUrl, p.mitraId, p.stock, p.status, p.removedAt,
            u.storeName, u.isClosed, u.isPlus, u.isGo, u.plusExpiresAt, u.goExpiresAt
     FROM cart_items ci
     JOIN products p ON p.id = ci.productId
     JOIN users u ON u.id = p.mitraId
     WHERE ci.userId = ? ORDER BY ci.updatedAt DESC`,
    userId,
  );
  return rows.map((r) => {
    const plan = getEffectivePlan(r, now);
    const storeVisible = plan !== "reguler";
    const available =
      r.removedAt == null && r.status === "Tersedia" && r.stock > 0 && !r.isClosed && r.qty <= r.stock;
    return {
      productId: r.productId,
      name: r.name,
      price: r.price,
      image: r.imageUrl,
      storeId: r.mitraId,
      storeName: r.storeName ?? "Toko Mitra",
      stock: r.stock,
      qty: r.qty,
      storeOpen: !r.isClosed,
      available,
      storeVisible,
    };
  });
}

/**
 * Menggabungkan keranjang tamu (localStorage) ke keranjang server saat login.
 * Jumlah dibatasi stok & maksimal 99; produk tidak valid diabaikan.
 */
export function mergeCart(userId: string, guestItems: CartLine[]): CartItemView[] {
  transaction((db) => {
    const now = new Date().toISOString();
    for (const raw of guestItems.slice(0, 100)) {
      const productId = String(raw.productId ?? "");
      const qty = Math.max(0, Math.min(99, Math.floor(Number(raw.qty) || 0)));
      if (!productId || qty <= 0) continue;
      const product = getOne<{ stock: number; status: string; isClosed: number; removedAt: string | null }>(
        db,
        `SELECT p.stock, p.status, u.isClosed, p.removedAt FROM products p JOIN users u ON u.id = p.mitraId WHERE p.id = ?`,
        productId,
      );
      if (!product || product.removedAt || product.status === "Nonaktif" || product.isClosed) continue;
      const existing = getOne<{ qty: number }>(
        db,
        "SELECT qty FROM cart_items WHERE userId = ? AND productId = ?",
        userId,
        productId,
      );
      const nextQty = Math.min(product.stock, Math.max(existing?.qty ?? 0, qty));
      if (nextQty <= 0) {
        db.prepare("DELETE FROM cart_items WHERE userId = ? AND productId = ?").run(userId, productId);
        continue;
      }
      db.prepare(
        `INSERT INTO cart_items (userId, productId, qty, updatedAt) VALUES (?, ?, ?, ?)
         ON CONFLICT(userId, productId) DO UPDATE SET qty = excluded.qty, updatedAt = excluded.updatedAt`,
      ).run(userId, productId, nextQty, now);
    }
  });
  return getCartItemViews(userId);
}

/** Menyimpan ulang keranjang pengguna (dipakai sinkronisasi klien). */
export function replaceCart(userId: string, items: CartLine[]): CartItemView[] {
  if (!Array.isArray(items)) throw new AppError("INVALID_CART", "Format keranjang tidak valid.");
  transaction((db) => {
    const now = new Date().toISOString();
    db.prepare("DELETE FROM cart_items WHERE userId = ?").run(userId);
    for (const raw of items.slice(0, 100)) {
      const productId = String(raw.productId ?? "");
      const qty = Math.max(0, Math.min(99, Math.floor(Number(raw.qty) || 0)));
      if (!productId || qty <= 0) continue;
      const product = getOne<{ stock: number; status: string; removedAt: string | null }>(
        db,
        "SELECT stock, status, removedAt FROM products WHERE id = ?",
        productId,
      );
      if (!product || product.removedAt || product.status === "Nonaktif" || product.stock <= 0) continue;
      db.prepare(
        `INSERT INTO cart_items (userId, productId, qty, updatedAt) VALUES (?, ?, ?, ?)
         ON CONFLICT(userId, productId) DO UPDATE SET qty = excluded.qty, updatedAt = excluded.updatedAt`,
      ).run(userId, productId, Math.min(qty, product.stock), now);
    }
  });
  return getCartItemViews(userId);
}
