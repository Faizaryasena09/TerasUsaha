import { getDb, transaction } from "@/lib/db/connection";
import { AppError } from "@/lib/errors";
import { getPlanLimits } from "@/config/business";
import { localDateKey, normalizeStoreSlug, RESERVED_STORE_SLUGS } from "@/lib/format";
import { getAll, getOne, writeAudit } from "./ledger.service";
import { countOrdersByStatusForMitra } from "./order.service";
import { newId } from "@/lib/utils";
import type { Category, Order, Product, User } from "@/types/models";

export interface MitraProduct extends Product {
  categoryName: string;
  categorySlug: string;
  soldCount: number;
}

export function getMitraProducts(mitraId: string): MitraProduct[] {
  return getAll<MitraProduct>(
    getDb(),
    `SELECT p.*, c.name AS categoryName, c.slug AS categorySlug,
            (SELECT COALESCE(SUM(oi.qty), 0) FROM order_items oi JOIN orders o ON o.id = oi.orderId
             WHERE oi.productId = p.id AND o.status = 'selesai') AS soldCount
     FROM products p JOIN categories c ON c.id = p.categoryId
     WHERE p.mitraId = ? AND p.removedAt IS NULL ORDER BY p.createdAt DESC`,
    mitraId,
  );
}

export interface SaveProductInput {
  id?: string | null;
  name: string;
  categoryId: string;
  description: string;
  keywords?: string;
  price: number;
  stock: number;
  status?: "Tersedia" | "Habis" | "Nonaktif";
  imageUrl: string;
}

function assertImageUrl(url: string): string {
  const clean = url.trim();
  if (!clean) return "";
  if (clean.length > 500 || !(clean.startsWith("/") || clean.startsWith("https://"))) {
    throw new AppError("INVALID_IMAGE", "URL gambar tidak valid.");
  }
  return clean;
}

function normalizeKeywords(raw: string): string {
  return raw
    .split(/[,\n]/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
    .filter((s, i, arr) => arr.indexOf(s) === i)
    .slice(0, 20)
    .join(", ");
}

export function saveProduct(mitraId: string, input: SaveProductInput): Product {
  const name = input.name.trim();
  const description = input.description.trim();
  const keywords = normalizeKeywords(input.keywords ?? "");
  const imageUrl = assertImageUrl(input.imageUrl);
  const price = Math.round(Number(input.price));
  const stock = Math.floor(Number(input.stock));
  if (name.length < 2) throw new AppError("INVALID_NAME", "Nama produk minimal 2 karakter.");
  if (name.length > 100) throw new AppError("INVALID_NAME", "Nama produk maksimal 100 karakter.");
  if (keywords.length > 300) throw new AppError("INVALID_KEYWORDS", "Kata kunci terlalu panjang.");
  if (!Number.isFinite(price) || price < 0 || price > 100_000_000) throw new AppError("INVALID_PRICE", "Harga produk tidak valid.");
  if (!Number.isFinite(stock) || stock < 0 || stock > 100_000) throw new AppError("INVALID_STOCK", "Stok produk tidak valid.");

  return transaction((db) => {
    const category = getOne<Category>(db, "SELECT * FROM categories WHERE id = ? AND isActive = 1", input.categoryId);
    if (!category) throw new AppError("INVALID_CATEGORY", "Kategori produk tidak ditemukan.");

    const nowIso = new Date().toISOString();
    let existing: Product | undefined;
    if (input.id) {
      existing = getOne<Product>(db, "SELECT * FROM products WHERE id = ? AND mitraId = ? AND removedAt IS NULL", input.id, mitraId);
      if (!existing) throw new AppError("PRODUCT_NOT_FOUND", "Produk tidak ditemukan.", 404);
    }

    let status: Product["status"];
    if (input.status === "Nonaktif") status = "Nonaktif";
    else status = stock > 0 ? "Tersedia" : "Habis";

    if (existing) {
      db.prepare(
        `UPDATE products SET name = ?, categoryId = ?, description = ?, keywords = ?, price = ?, stock = ?, status = ?, imageUrl = ?,
           isHighlighted = CASE WHEN ? = 'Nonaktif' OR ? <= 0 THEN 0 ELSE isHighlighted END,
           promotionExpiresAt = CASE WHEN ? = 'Nonaktif' OR ? <= 0 THEN NULL ELSE promotionExpiresAt END,
           updatedAt = ? WHERE id = ? AND mitraId = ?`,
      ).run(name, input.categoryId, description, keywords, price, stock, status, imageUrl, status, stock, status, stock, nowIso, existing.id, mitraId);
      return getOne<Product>(db, "SELECT * FROM products WHERE id = ?", existing.id)!;
    }

    const id = newId("prd");
    db.prepare(
      `INSERT INTO products (id, mitraId, categoryId, name, description, keywords, price, stock, status, imageUrl, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(id, mitraId, input.categoryId, name, description, keywords, price, stock, status, imageUrl, nowIso, nowIso);
    return getOne<Product>(db, "SELECT * FROM products WHERE id = ?", id)!;
  });
}

export function deleteProduct(mitraId: string, productId: string): void {
  transaction((db) => {
    const product = getOne<Product>(db, "SELECT * FROM products WHERE id = ? AND mitraId = ? AND removedAt IS NULL", productId, mitraId);
    if (!product) throw new AppError("PRODUCT_NOT_FOUND", "Produk tidak ditemukan.", 404);
    const nowIso = new Date().toISOString();
    // Soft delete: riwayat pesanan tetap utuh, produk hilang dari katalog & keranjang.
    db.prepare(
      "UPDATE products SET removedAt = ?, status = 'Nonaktif', isHighlighted = 0, promotionExpiresAt = NULL, updatedAt = ? WHERE id = ?",
    ).run(nowIso, nowIso, productId);
    db.prepare("DELETE FROM cart_items WHERE productId = ?").run(productId);
  });
}

export interface UpdateStoreInput {
  storeName: string;
  storeSlug?: string;
  storeDesc: string;
  storePhoto: string;
  storeCover: string;
  locationText: string;
  lat: number | null;
  lon: number | null;
  openTime: string;
  closeTime: string;
  phone: string;
  danaNumber: string;
  gopayNumber: string;
  bankAccount: string;
  qrisUrl: string;
}

function assertAsset(value: string): string {
  const clean = value.trim();
  if (!clean) return "";
  if (clean.length > 500 || !(clean.startsWith("/") || clean.startsWith("https://"))) {
    throw new AppError("INVALID_URL", "URL gambar/pembayaran tidak valid.");
  }
  return clean;
}

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function updateStore(mitraId: string, input: UpdateStoreInput): void {
  const storeName = input.storeName.trim();
  const storeDesc = input.storeDesc.trim();
  const locationText = input.locationText.trim();
  const phone = input.phone.trim();
  if (storeName.length < 2) throw new AppError("INVALID_STORE", "Nama usaha minimal 2 karakter.");
  if (locationText.length < 5) throw new AppError("INVALID_LOCATION", "Alamat usaha minimal 5 karakter.");
  if (phone.length < 8) throw new AppError("INVALID_PHONE", "Nomor WhatsApp tidak valid.");
  if (!TIME_RE.test(input.openTime) || !TIME_RE.test(input.closeTime)) {
    throw new AppError("INVALID_TIME", "Format jam buka/tutup tidak valid (HH:MM).");
  }
  const lat = input.lat == null ? null : Number(input.lat);
  const lon = input.lon == null ? null : Number(input.lon);
  if (lat != null && (!Number.isFinite(lat) || lat < -90 || lat > 90)) throw new AppError("INVALID_COORDINATES", "Koordinat lintang tidak valid.");
  if (lon != null && (!Number.isFinite(lon) || lon < -180 || lon > 180)) throw new AppError("INVALID_COORDINATES", "Koordinat bujur tidak valid.");

  transaction((db) => {
    const current = getOne<User>(db, "SELECT * FROM users WHERE id = ? AND role = 'mitra'", mitraId);
    if (!current) throw new AppError("STORE_NOT_FOUND", "Toko tidak ditemukan.", 404);

    const limits = getPlanLimits(current);
    const requestedRaw = (input.storeSlug ?? "").trim();
    const requestedSlug = requestedRaw ? normalizeStoreSlug(requestedRaw) : "";
    const currentSlug = normalizeStoreSlug(current.storeSlug);

    let nextSlug: string | null = current.storeSlug ? currentSlug : null;
    let nextSlugUpdatedAt: string | null = current.storeSlugUpdatedAt ?? null;
    const now = new Date();
    const nowIso = now.toISOString();

    if (requestedRaw) {
      if (requestedSlug.length < 3) {
        throw new AppError("INVALID_SLUG", "URL toko minimal 3 karakter dan hanya boleh huruf, angka, atau tanda hubung.");
      }
      if (RESERVED_STORE_SLUGS.has(requestedSlug)) {
        throw new AppError("INVALID_SLUG", "URL toko ini tidak dapat digunakan. Silakan pilih nama URL lain.");
      }

      const isChanging = requestedSlug !== currentSlug;
      if (isChanging) {
        if (current.storeSlugUpdatedAt) {
          const last = new Date(current.storeSlugUpdatedAt).getTime();
          if (Number.isFinite(last)) {
            const nextAllowed = last + 30 * 24 * 60 * 60 * 1000;
            if (now.getTime() < nextAllowed) {
              const nextDate = new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "long", year: "numeric", timeZone: "Asia/Jakarta" }).format(new Date(nextAllowed));
              throw new AppError("SLUG_COOLDOWN", `URL toko hanya bisa diubah 1 kali dalam 30 hari. Anda bisa mengubahnya lagi setelah ${nextDate}.`);
            }
          }
        }
        const taken = getOne<{ id: string }>(db, "SELECT id FROM users WHERE storeSlug = ? AND id != ? AND role = 'mitra'", requestedSlug, mitraId);
        if (taken) {
          throw new AppError("SLUG_TAKEN", "URL toko sudah dipakai mitra lain. Silakan pilih URL yang berbeda.");
        }
        nextSlug = requestedSlug;
        nextSlugUpdatedAt = nowIso;
      } else {
        nextSlug = currentSlug || requestedSlug;
      }
    } else {
      // Kosongkan input: jika sudah punya custom slug, pertahankan; jika belum, biarkan null (pakai default nama toko).
      nextSlug = currentSlug || null;
    }

    db.prepare(
      `UPDATE users SET storeName = ?, storeSlug = ?, storeSlugUpdatedAt = ?, storeDesc = ?, storePhoto = ?, storeCover = ?, locationText = ?, lat = ?, lon = ?,
         openTime = ?, closeTime = ?, phone = ?, danaNumber = ?, gopayNumber = ?, bankAccount = ?, qrisUrl = ?, updatedAt = ?
       WHERE id = ? AND role = 'mitra'`,
    ).run(
      storeName,
      nextSlug,
      nextSlugUpdatedAt,
      storeDesc,
      assertAsset(input.storePhoto) || null,
      assertAsset(input.storeCover) || null,
      locationText,
      lat,
      lon,
      input.openTime,
      input.closeTime,
      phone,
      input.danaNumber.trim() || null,
      input.gopayNumber.trim() || null,
      input.bankAccount.trim() || null,
      assertAsset(input.qrisUrl) || null,
      nowIso,
      mitraId,
    );
  });
}

export function toggleStoreClosed(mitraId: string, closed: boolean): { isClosed: boolean } {
  const db = getDb();
  const result = db.prepare("UPDATE users SET isClosed = ?, updatedAt = ? WHERE id = ? AND role = 'mitra'").run(
    closed ? 1 : 0,
    new Date().toISOString(),
    mitraId,
  );
  if (Number(result.changes) !== 1) throw new AppError("STORE_NOT_FOUND", "Toko tidak ditemukan.", 404);
  return { isClosed: closed };
}

export interface MitraOverview {
  productCount: number;
  activeProductCount: number;
  lowStock: MitraProduct[];
  statusCounts: Record<string, number>;
  activeOrders: number;
  revenue: number;
  adminFee: number;
  completedOrders: number;
  todayOrders: number;
  todayRevenue: number;
  highlightedCount: number;
  bannerSlots: number;
  plan: string;
  canHighlight: boolean;
}

export function getMitraOverview(mitra: User): MitraOverview {
  const db = getDb();
  const products = getMitraProducts(mitra.id);
  const statusCounts = countOrdersByStatusForMitra(mitra.id);
  const completed = getAll<Order>(db, "SELECT * FROM orders WHERE mitraId = ? AND status = 'selesai'", mitra.id);
  const revenue = completed.reduce((sum, o) => sum + o.totalPrice, 0);
  const adminFee = completed.reduce((sum, o) => sum + o.adminFeeTotal, 0);
  const todayKey = localDateKey(new Date());
  const today = completed.filter((o) => localDateKey(o.completedAt ?? o.createdAt) === todayKey);
  const limits = getPlanLimits(mitra);
  const activeOrders =
    (statusCounts.menunggu_verifikasi ?? 0) + (statusCounts.diproses ?? 0) + (statusCounts.siap ?? 0);
  return {
    productCount: products.length,
    activeProductCount: products.filter((p) => p.status === "Tersedia" && p.stock > 0).length,
    lowStock: products.filter((p) => p.status !== "Nonaktif" && p.stock <= 5).slice(0, 5),
    statusCounts,
    activeOrders,
    revenue,
    adminFee,
    completedOrders: completed.length,
    todayOrders: today.length,
    todayRevenue: today.reduce((sum, o) => sum + o.totalPrice, 0),
    highlightedCount: products.filter((p) => p.isHighlighted).length,
    bannerSlots: limits.bannerSlots,
    plan: limits.plan,
    canHighlight: limits.canHighlight,
  };
}

export interface MitraAnalytics {
  days: number;
  revenue: number;
  adminFee: number;
  net: number;
  portions: number;
  orderCount: number;
  aov: number;
  daily: { date: string; label: string; revenue: number; orders: number }[];
  topProducts: { name: string; qty: number; revenue: number }[];
  statusCounts: Record<string, number>;
}

/** Analitik berbasis data tersimpan: omzet = total pesanan selesai, biaya admin = adminFeeTotal tersimpan. */
export function getMitraAnalytics(mitraId: string, days = 30): MitraAnalytics {
  const db = getDb();
  const span = Math.min(Math.max(Math.floor(days), 7), 90);
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (span - 1));

  const completed = getAll<Order>(
    db,
    "SELECT * FROM orders WHERE mitraId = ? AND status = 'selesai' AND COALESCE(completedAt, createdAt) >= ?",
    mitraId,
    start.toISOString(),
  );
  const items = getAll<{ name: string; qty: number; revenue: number }>(
    db,
    `SELECT oi.name AS name, SUM(oi.qty) AS qty, SUM(oi.qty * oi.price) AS revenue
     FROM order_items oi JOIN orders o ON o.id = oi.orderId
     WHERE o.mitraId = ? AND o.status = 'selesai' AND COALESCE(o.completedAt, o.createdAt) >= ?
     GROUP BY oi.name ORDER BY qty DESC LIMIT 8`,
    mitraId,
    start.toISOString(),
  );

  const dailyMap = new Map<string, { revenue: number; orders: number }>();
  for (let i = 0; i < span; i += 1) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    dailyMap.set(localDateKey(d), { revenue: 0, orders: 0 });
  }
  let revenue = 0;
  let adminFee = 0;
  let portions = 0;
  for (const order of completed) {
    revenue += order.totalPrice;
    adminFee += order.adminFeeTotal;
    const key = localDateKey(order.completedAt ?? order.createdAt);
    const bucket = dailyMap.get(key);
    if (bucket) {
      bucket.revenue += order.totalPrice;
      bucket.orders += 1;
    }
  }
  for (const it of items) portions += Number(it.qty ?? 0);
  const itemPortions = getAll<{ c: number }>(
    db,
    `SELECT COALESCE(SUM(oi.qty), 0) AS c FROM order_items oi JOIN orders o ON o.id = oi.orderId
     WHERE o.mitraId = ? AND o.status = 'selesai' AND COALESCE(o.completedAt, o.createdAt) >= ?`,
    mitraId,
    start.toISOString(),
  )[0]?.c ?? 0;
  portions = Number(itemPortions);
  const orderCount = completed.length;
  const daily = [...dailyMap.entries()].map(([date, v]) => ({ date, label: date.slice(5), ...v }));
  return {
    days: span,
    revenue,
    adminFee,
    net: revenue - adminFee,
    portions,
    orderCount,
    aov: orderCount > 0 ? Math.round(revenue / orderCount) : 0,
    daily,
    topProducts: items.map((i) => ({ name: i.name, qty: Number(i.qty), revenue: Number(i.revenue) })),
    statusCounts: countOrdersByStatusForMitra(mitraId),
  };
}

/** Catat perubahan pengaturan toko ke audit log (dipanggil action). */
export function auditStoreUpdate(actor: { id: string; name: string }): void {
  writeAudit(getDb(), {
    actorId: actor.id,
    actorName: actor.name,
    action: "toko_diperbarui",
    targetType: "user",
    targetId: actor.id,
    detail: "Mitra memperbarui pengaturan toko",
  });
}


export function updateStoreSlug(mitraId: string, rawSlug: string): { slug: string; nextChangeAt: string } {
  const slug = normalizeStoreSlug(rawSlug);
  if (slug.length < 3) throw new AppError("INVALID_SLUG", "URL toko minimal 3 karakter (huruf/angka).");
  if (slug.length > 60) throw new AppError("INVALID_SLUG", "URL toko terlalu panjang.");
  if (RESERVED_STORE_SLUGS.has(slug)) throw new AppError("SLUG_RESERVED", "URL ini tidak bisa dipakai. Pilih nama lain.");

  return transaction((db) => {
    const user = getOne<User>(db, "SELECT * FROM users WHERE id = ? AND role = 'mitra' AND deletedAt IS NULL", mitraId);
    if (!user) throw new AppError("USER_NOT_FOUND", "Akun mitra tidak ditemukan.", 404);

    const current = normalizeStoreSlug((user as unknown as { storeSlug?: string | null }).storeSlug);
    if (current && current === slug) {
      const last = (user as unknown as { storeSlugUpdatedAt?: string | null }).storeSlugUpdatedAt;
      const next = last ? new Date(new Date(last).getTime() + 30 * 24 * 60 * 60 * 1000).toISOString() : new Date().toISOString();
      return { slug, nextChangeAt: next };
    }

    const last = (user as unknown as { storeSlugUpdatedAt?: string | null }).storeSlugUpdatedAt;
    if (last) {
      const nextMs = new Date(last).getTime() + 30 * 24 * 60 * 60 * 1000;
      if (Date.now() < nextMs) {
        const nextDate = new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeZone: "Asia/Jakarta" }).format(new Date(nextMs));
        throw new AppError("SLUG_COOLDOWN", `URL toko hanya bisa diganti 1 bulan sekali. Bisa diganti lagi setelah ${nextDate}.`);
      }
    }

    const taken = getOne<{ id: string }>(
      db,
      "SELECT id FROM users WHERE id != ? AND role = 'mitra' AND deletedAt IS NULL AND lower(COALESCE(storeSlug, '')) = ?",
      mitraId,
      slug,
    );
    if (taken) throw new AppError("SLUG_TAKEN", "URL toko ini sudah dipakai mitra lain. Coba variasi lain.");

    // Also block if another store's auto-slug name would conflict? best-effort: block exact match with existing storeName slug.
    const others = getAll<{ id: string; storeName: string | null; storeSlug: string | null }>(
      db,
      "SELECT id, storeName, storeSlug FROM users WHERE id != ? AND role = 'mitra' AND deletedAt IS NULL",
      mitraId,
    );
    const conflict = others.find((o) => (normalizeStoreSlug(o.storeSlug) || normalizeStoreSlug(o.storeName)) === slug);
    if (conflict) throw new AppError("SLUG_TAKEN", "URL toko ini sudah dipakai mitra lain. Coba variasi lain.");

    const now = new Date().toISOString();
    db.prepare("UPDATE users SET storeSlug = ?, storeSlugUpdatedAt = ?, updatedAt = ? WHERE id = ?").run(slug, now, now, mitraId);
    return { slug, nextChangeAt: new Date(new Date(now).getTime() + 30 * 24 * 60 * 60 * 1000).toISOString() };
  });
}
