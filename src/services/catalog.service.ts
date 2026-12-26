import { getDb } from "@/lib/db/connection";
import { getAll, getOne } from "./ledger.service";
import { BUSINESS, getEffectivePlan, getPlanLimits, type PlanHolder } from "@/config/business";
import { haversineKm } from "@/lib/utils";
import { slugifyStoreName, normalizeStoreSlug } from "@/lib/format";
import type { Banner, Category, ProductView, StoreView } from "@/types/models";

type StoreCols = PlanHolder & {
  storeName: string;
  storeDesc: string;
  storeSlug: string | null;
  storeSlugUpdatedAt: string | null;
  storeIsClosed: number;
  storeLat: number | null;
  storeLon: number | null;
  storeLocation: string;
  storePhoto: string | null;
  isClosed: number;
  openTime: string;
  closeTime: string;
};

type RawProduct = ProductView & StoreCols & { storeIsPlus: number; storeIsGo: number };

export interface ProductFilters {
  q?: string;
  categorySlug?: string;
  storeId?: string;
  minPrice?: number;
  maxPrice?: number;
  availableOnly?: boolean;
  highlightedOnly?: boolean;
  sort?: "terbaru" | "termurah" | "termahal" | "populer" | "terdekat";
  lat?: number | null;
  lon?: number | null;
  page?: number;
  limit?: number;
}

export interface ProductListResult {
  items: ProductView[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

const BASE_PRODUCT_SQL = `
  SELECT p.*, c.name AS categoryName, c.slug AS categorySlug, c.icon AS categoryIcon,
         u.storeName AS storeName, u.storeDesc AS storeDesc, u.isClosed AS storeIsClosed,
         u.isPlus AS storeIsPlus, u.isGo AS storeIsGo, u.plusExpiresAt AS plusExpiresAt,
         u.goExpiresAt AS goExpiresAt, u.bonusBannerSlots AS bonusBannerSlots,
         u.bonusPlusGoSlots AS bonusPlusGoSlots, u.isClosed, u.openTime, u.closeTime,
         u.lat AS storeLat, u.lon AS storeLon,
         u.locationText AS storeLocation, u.storePhoto AS storePhoto,
         (SELECT COALESCE(SUM(oi.qty), 0) FROM order_items oi JOIN orders o ON o.id = oi.orderId
          WHERE oi.productId = p.id AND o.status = 'selesai') AS soldCount
  FROM products p
  JOIN users u ON u.id = p.mitraId
  JOIN categories c ON c.id = p.categoryId
  WHERE p.removedAt IS NULL AND p.status != 'Nonaktif' AND u.status = 'active' AND u.deletedAt IS NULL
`;

function decorate(row: RawProduct, now: Date, lat?: number | null, lon?: number | null): ProductView {
  const limits = getPlanLimits(row, now);
  const highlighted =
    Boolean(row.isHighlighted) &&
    limits.canHighlight &&
    (!row.promotionExpiresAt || new Date(row.promotionExpiresAt).getTime() > now.getTime());
  return {
    id: row.id,
    mitraId: row.mitraId,
    categoryId: row.categoryId,
    name: row.name,
    description: row.description,
    keywords: row.keywords ?? "",
    price: row.price,
    stock: row.stock,
    status: row.status,
    imageUrl: row.imageUrl,
    isHighlighted: row.isHighlighted,
    promotionExpiresAt: row.promotionExpiresAt,
    removedAt: row.removedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    categoryName: row.categoryName,
    categorySlug: row.categorySlug,
    categoryIcon: row.categoryIcon,
    storeName: row.storeName,
    storeSlug: slugifyStoreName(row.storeName),
    storeDesc: row.storeDesc,
    storeIsClosed: row.storeIsClosed,
    storeIsPlus: row.storeIsPlus,
    storeIsGo: row.storeIsGo,
    storeLat: row.storeLat,
    storeLon: row.storeLon,
    storeLocation: row.storeLocation,
    storePhoto: row.storePhoto,
    highlighted,
    storeHasPage: limits.canHaveStorePage,
    soldCount: Number(row.soldCount ?? 0),
    distanceKm:
      lat != null && lon != null ? haversineKm(lat, lon, row.storeLat, row.storeLon) : null,
  };
}

export function listProducts(filters: ProductFilters = {}): ProductListResult {
  const db = getDb();
  const now = new Date();
  const where: string[] = [];
  const params: (string | number)[] = [];

  if (filters.q?.trim()) {
    const like = `%${filters.q.trim()}%`;
    where.push("(p.name LIKE ? OR p.description LIKE ? OR p.keywords LIKE ? OR u.storeName LIKE ? OR c.name LIKE ?)");
    params.push(like, like, like, like, like);
  }
  if (filters.categorySlug) {
    where.push("c.slug = ?");
    params.push(filters.categorySlug);
  }
  if (filters.storeId) {
    where.push("p.mitraId = ?");
    params.push(filters.storeId);
  }
  if (typeof filters.minPrice === "number" && Number.isFinite(filters.minPrice)) {
    where.push("p.price >= ?");
    params.push(filters.minPrice);
  }
  if (typeof filters.maxPrice === "number" && Number.isFinite(filters.maxPrice)) {
    where.push("p.price <= ?");
    params.push(filters.maxPrice);
  }
  if (filters.availableOnly) {
    where.push("p.stock > 0 AND p.status = 'Tersedia'");
  }

  const rows = getAll<RawProduct>(
    db,
    `${BASE_PRODUCT_SQL} ${where.length ? `AND ${where.join(" AND ")}` : ""}`,
    ...params,
  );
  const lat = filters.lat ?? null;
  const lon = filters.lon ?? null;
  let items = rows.map((r) => decorate(r, now, lat, lon));

  if (filters.highlightedOnly) items = items.filter((p) => p.highlighted);

  const sort = filters.sort ?? "terbaru";
  if (sort === "termurah") items.sort((a, b) => a.price - b.price || a.name.localeCompare(b.name));
  else if (sort === "termahal") items.sort((a, b) => b.price - a.price || a.name.localeCompare(b.name));
  else if (sort === "populer") items.sort((a, b) => b.soldCount - a.soldCount || b.createdAt.localeCompare(a.createdAt));
  else if (sort === "terdekat" && lat != null && lon != null) {
    items.sort((a, b) => (a.distanceKm ?? 1e9) - (b.distanceKm ?? 1e9) || b.soldCount - a.soldCount);
  } else {
    items.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.name.localeCompare(b.name));
  }

  const total = items.length;
  const limit = Math.min(Math.max(Math.floor(filters.limit ?? 12), 1), 60);
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const page = Math.min(Math.max(Math.floor(filters.page ?? 1), 1), totalPages);
  items = items.slice((page - 1) * limit, page * limit);
  return { items, total, page, limit, totalPages };
}

export function getProductById(id: string): ProductView | null {
  const db = getDb();
  const row = getOne<RawProduct>(db, `${BASE_PRODUCT_SQL} AND p.id = ?`, id);
  return row ? decorate(row, new Date()) : null;
}

/** Produk terkait dari kategori yang sama (atau toko yang sama). */
export function getRelatedProducts(product: ProductView, limit = 4): ProductView[] {
  const db = getDb();
  const rows = getAll<RawProduct>(
    db,
    `${BASE_PRODUCT_SQL} AND p.id != ? AND (p.categoryId = ? OR p.mitraId = ?)
     ORDER BY CASE WHEN p.categoryId = ? THEN 0 ELSE 1 END, p.createdAt DESC LIMIT ?`,
    product.id,
    product.categoryId,
    product.mitraId,
    product.categoryId,
    limit,
  );
  const now = new Date();
  return rows.map((r) => decorate(r, now));
}

export function getCategories(activeOnly = true): (Category & { productCount: number })[] {
  const db = getDb();
  const rows = getAll<Category & { productCount: number }>(
    db,
    `SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.categoryId = c.id AND p.removedAt IS NULL AND p.status != 'Nonaktif') AS productCount
     FROM categories c ${activeOnly ? "WHERE c.isActive = 1" : ""} ORDER BY c.sortOrder ASC, c.name ASC`,
  );
  return rows;
}

export function getActiveBanners(): Banner[] {
  const db = getDb();
  const now = new Date().toISOString();
  return getAll<Banner>(
    db,
    `SELECT * FROM banners WHERE isActive = 1
       AND (startsAt IS NULL OR startsAt <= ?) AND (endsAt IS NULL OR endsAt >= ?)
     ORDER BY slot ASC, createdAt DESC`,
    now,
    now,
  );
}

/** Direktori toko. Secara bawaan hanya mitra TerasPlus/TerasGo aktif (aturan visibilitas terpusat). */
export function getStoreViews(options: { includeAll?: boolean; limit?: number } = {}): StoreView[] {
  const db = getDb();
  const now = new Date();
  const rows = getAll<StoreCols & { id: string; name: string; phone: string; createdAt: string; storeCover: string | null; lat: number | null; lon: number | null; locationText: string | null; storeDesc: string | null; balance: number; points: number; email: string }>(
    db,
    `SELECT * FROM users WHERE role = 'mitra' AND status = 'active' AND deletedAt IS NULL ORDER BY createdAt DESC`,
  );
  const productCounts = getAll<{ mitraId: string; c: number }>(
    db,
    `SELECT mitraId, COUNT(*) AS c FROM products WHERE removedAt IS NULL AND status != 'Nonaktif' GROUP BY mitraId`,
  );
  const countMap = new Map(productCounts.map((r) => [r.mitraId, r.c]));

  let stores = rows
    .map((u): StoreView => {
      const plan = getEffectivePlan(u, now);
      const custom = normalizeStoreSlug(u.storeSlug);
      return {
        id: u.id,
        slug: custom || slugifyStoreName(u.storeName ?? "toko"),
        name: u.storeName ?? "Toko Mitra",
        ownerName: u.name,
        description: u.storeDesc ?? "",
        photo: u.storePhoto,
        cover: u.storeCover,
        address: u.locationText ?? "",
        lat: u.lat,
        lon: u.lon,
        isClosed: Boolean(u.isClosed),
        openTime: u.openTime,
        closeTime: u.closeTime,
        phone: u.phone,
        plan,
        isPlus: plan === "plus",
        isGo: plan === "go",
        plusExpiresAt: u.plusExpiresAt ?? null,
        goExpiresAt: u.goExpiresAt ?? null,
        productCount: countMap.get(u.id) ?? 0,
        distanceKm: null,
        createdAt: u.createdAt,
      };
    })
    .filter((s) => options.includeAll || !BUSINESS.visibility.storePageRequiresSubscription || s.plan !== "reguler");

  // Pastikan slug unik (jika nama toko sama, tambahkan sufiks id singkat).
  const seen = new Map<string, number>();
  stores = stores.map((s) => {
    const base = s.slug || "toko";
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    if (n === 1) return s;
    const suffix = s.id.replace(/[^a-z0-9]/gi, "").slice(-4).toLowerCase() || String(n);
    return { ...s, slug: `${base}-${suffix}` };
  });

  stores.sort((a, b) => Number(b.isGo) - Number(a.isGo) || b.productCount - a.productCount);
  if (options.limit) stores = stores.slice(0, options.limit);
  return stores;
}

export function getStoreById(id: string): StoreView | null {
  return getStoreViews({ includeAll: true }).find((s) => s.id === id) ?? null;
}

export function getStoreBySlugOrId(slugOrId: string): StoreView | null {
  const stores = getStoreViews({ includeAll: true });
  return stores.find((s) => s.slug === slugOrId) ?? stores.find((s) => s.id === slugOrId) ?? null;
}

export function isStorePageVisible(store: StoreView): boolean {
  return !BUSINESS.visibility.storePageRequiresSubscription || store.plan !== "reguler";
}

export function getHomeData() {
  const stores = getStoreViews({ limit: 6 });
  return {
    categories: getCategories(true),
    banners: getActiveBanners(),
    highlighted: listProducts({ highlightedOnly: true, limit: 8, sort: "populer" }).items,
    stores,
    popular: listProducts({ sort: "populer", limit: 8 }).items,
    newest: listProducts({ sort: "terbaru", limit: 8 }).items,
    totalProducts: listProducts({ limit: 1 }).total,
  };
}
