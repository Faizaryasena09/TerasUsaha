import { getDb, transaction } from "@/lib/db/connection";
import { AppError } from "@/lib/errors";
import { BUSINESS, getEffectivePlan, getPlanLimits } from "@/config/business";
import { localDateKey } from "@/lib/format";
import { slugify, newId } from "@/lib/utils";
import { addPoints, addWallet, getAll, getOne, writeAudit } from "./ledger.service";
import { getMaintenanceInfo } from "./maintenance.service";
import type {
  AuditLog,
  Banner,
  Category,
  Membership,
  Order,
  PasswordResetRequest,
  Product,
  ProductView,
  SafeUser,
  User,
} from "@/types/models";

export interface AdminOverview {
  users: { customers: number; mitras: number; admins: number; suspended: number };
  products: { total: number; active: number; highlighted: number };
  orders: { total: number; byStatus: Record<string, number>; revenue: number; adminFee: number };
  topups: { pending: number; approvedAmount: number; pendingAmount: number };
  memberships: { active: number; plus: number; go: number; revenue: number };
  liabilities: { balance: number; points: number };
  daily: { date: string; label: string; revenue: number; orders: number }[];
  recentOrders: Order[];
  auditLogs: AuditLog[];
}

export function getAdminOverview(): AdminOverview {
  const db = getDb();
  const now = new Date();
  const byStatusRows = getAll<{ status: string; c: number }>(db, "SELECT status, COUNT(*) AS c FROM orders GROUP BY status");
  const byStatus = Object.fromEntries(byStatusRows.map((r) => [r.status, Number(r.c)]));

  const completed = getAll<Order>(db, "SELECT * FROM orders WHERE status = 'selesai'");
  const revenue = completed.reduce((s, o) => s + o.totalPrice, 0);
  const adminFee = completed.reduce((s, o) => s + o.adminFeeTotal, 0);

  const topupRows = getAll<{ status: string; c: number; total: number }>(
    db,
    "SELECT status, COUNT(*) AS c, COALESCE(SUM(amount), 0) AS total FROM topups GROUP BY status",
  );
  const pendingTopups = topupRows
    .filter((r) => r.status === "menunggu_verifikasi" || r.status === "menunggu_pembayaran")
    .reduce((s, r) => s + Number(r.c), 0);
  const pendingAmount = topupRows
    .filter((r) => r.status === "menunggu_verifikasi" || r.status === "menunggu_pembayaran")
    .reduce((s, r) => s + Number(r.total), 0);
  const approvedAmount = topupRows.filter((r) => r.status === "disetujui").reduce((s, r) => s + Number(r.total), 0);

  const userRows = getAll<{ role: string; status: string; c: number }>(
    db,
    "SELECT role, status, COUNT(*) AS c FROM users WHERE deletedAt IS NULL GROUP BY role, status",
  );
  const findUsers = (role: string) => userRows.filter((r) => r.role === role && r.status === "active").reduce((s, r) => s + Number(r.c), 0);

  const membershipsAll = getAll<Membership>(db, "SELECT * FROM memberships");
  const activeMemberships = getAll<User>(db, "SELECT * FROM users WHERE role = 'mitra' AND status = 'active' AND deletedAt IS NULL")
    .map((u) => getEffectivePlan(u, now))
    .filter((p) => p !== "reguler");

  const users = getAll<{ balance: number; points: number }>(db, "SELECT balance, points FROM users WHERE deletedAt IS NULL");
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - 6);
  const dailyMap = new Map<string, { revenue: number; orders: number }>();
  for (let i = 0; i < 7; i += 1) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    dailyMap.set(localDateKey(d), { revenue: 0, orders: 0 });
  }
  for (const o of completed) {
    const bucket = dailyMap.get(localDateKey(o.completedAt ?? o.createdAt));
    if (bucket) {
      bucket.revenue += o.totalPrice;
      bucket.orders += 1;
    }
  }

  return {
    users: {
      customers: findUsers("customer"),
      mitras: findUsers("mitra"),
      admins: findUsers("admin"),
      suspended: userRows.filter((r) => r.status === "suspended").reduce((s, r) => s + Number(r.c), 0),
    },
    products: {
      total: getOne<{ c: number }>(db, "SELECT COUNT(*) AS c FROM products WHERE removedAt IS NULL")?.c ?? 0,
      active: getOne<{ c: number }>(db, "SELECT COUNT(*) AS c FROM products WHERE removedAt IS NULL AND status = 'Tersedia'")?.c ?? 0,
      highlighted: getOne<{ c: number }>(db, "SELECT COUNT(*) AS c FROM products WHERE removedAt IS NULL AND isHighlighted = 1")?.c ?? 0,
    },
    orders: {
      total: Object.values(byStatus).reduce((s, n) => s + n, 0),
      byStatus,
      revenue,
      adminFee,
    },
    topups: { pending: pendingTopups, approvedAmount, pendingAmount },
    memberships: {
      active: activeMemberships.length,
      plus: activeMemberships.filter((p) => p === "plus").length,
      go: activeMemberships.filter((p) => p === "go").length,
      revenue: membershipsAll.reduce((s, m) => s + (m.status === "dibatalkan" ? 0 : m.price), 0),
    },
    liabilities: {
      balance: users.reduce((s, u) => s + u.balance, 0),
      points: users.reduce((s, u) => s + u.points, 0),
    },
    daily: [...dailyMap.entries()].map(([date, v]) => ({ date, label: date.slice(5), ...v })),
    recentOrders: getAll<Order>(db, "SELECT * FROM orders ORDER BY createdAt DESC LIMIT 6"),
    auditLogs: getAuditLogs(8),
  };
}

export function listUsers(options: { q?: string; role?: string } = {}): (SafeUser & { plan?: string; bannerSlots?: number })[] {
  const db = getDb();
  const where: string[] = ["deletedAt IS NULL"];
  const params: string[] = [];
  if (options.q?.trim()) {
    const like = `%${options.q.trim()}%`;
    where.push("(name LIKE ? OR email LIKE ? OR storeName LIKE ? OR phone LIKE ?)");
    params.push(like, like, like, like);
  }
  if (options.role && ["customer", "mitra", "admin"].includes(options.role)) {
    where.push("role = ?");
    params.push(options.role);
  }
  const rows = getAll<User>(db, `SELECT * FROM users WHERE ${where.join(" AND ")} ORDER BY createdAt DESC LIMIT 500`, ...params);
  const now = new Date();
  return rows.map((u) => {
    const safe: Partial<User> = { ...u };
    delete safe.passwordHash;
    const limits = getPlanLimits(u, now);
    return { ...(safe as SafeUser), plan: limits.plan, bannerSlots: limits.bannerSlots };
  });
}

export function adjustBalance(
  actor: { id: string; name: string },
  userId: string,
  amountInput: number,
  note: string,
): { balanceAfter: number } {
  const amount = Math.round(Number(amountInput));
  const reason = note.trim();
  if (!Number.isFinite(amount) || amount === 0) throw new AppError("INVALID_AMOUNT", "Nominal penyesuaian tidak boleh nol.");
  if (Math.abs(amount) > 100_000_000) throw new AppError("INVALID_AMOUNT", "Nominal penyesuaian terlalu besar.");
  if (reason.length < 3) throw new AppError("NOTE_REQUIRED", "Tuliskan alasan penyesuaian saldo.");
  return transaction((db) => {
    const user = getOne<User>(db, "SELECT * FROM users WHERE id = ? AND deletedAt IS NULL", userId);
    if (!user) throw new AppError("USER_NOT_FOUND", "Pengguna tidak ditemukan.", 404);
    const nowIso = new Date().toISOString();
    const balanceAfter = addWallet(db, {
      userId,
      type: "penyesuaian_admin",
      amount,
      referenceType: "admin",
      referenceId: actor.id,
      note: reason.slice(0, 300),
      createdAt: nowIso,
    });
    writeAudit(db, {
      actorId: actor.id,
      actorName: actor.name,
      action: "penyesuaian_saldo",
      targetType: "user",
      targetId: userId,
      detail: `${amount > 0 ? "+" : ""}${amount} untuk ${user.email}: ${reason}`,
      createdAt: nowIso,
    });
    return { balanceAfter };
  });
}

export function adjustPoints(
  actor: { id: string; name: string },
  userId: string,
  amountInput: number,
  note: string,
): { pointsAfter: number } {
  const amount = Math.round(Number(amountInput));
  const reason = note.trim();
  if (!Number.isFinite(amount) || amount === 0) throw new AppError("INVALID_AMOUNT", "Jumlah poin tidak boleh nol.");
  if (Math.abs(amount) > 10_000_000) throw new AppError("INVALID_AMOUNT", "Jumlah penyesuaian poin terlalu besar.");
  if (reason.length < 3) throw new AppError("NOTE_REQUIRED", "Tuliskan alasan penyesuaian poin.");
  return transaction((db) => {
    const user = getOne<User>(db, "SELECT * FROM users WHERE id = ? AND deletedAt IS NULL", userId);
    if (!user) throw new AppError("USER_NOT_FOUND", "Pengguna tidak ditemukan.", 404);
    const nowIso = new Date().toISOString();
    const pointsAfter = addPoints(db, {
      userId,
      type: "penyesuaian_admin",
      amount,
      referenceType: "admin",
      referenceId: actor.id,
      note: reason.slice(0, 300),
      createdAt: nowIso,
    });
    writeAudit(db, {
      actorId: actor.id,
      actorName: actor.name,
      action: "penyesuaian_poin",
      targetType: "user",
      targetId: userId,
      detail: `${amount > 0 ? "+" : ""}${amount} poin untuk ${user.email}: ${reason}`,
      createdAt: nowIso,
    });
    return { pointsAfter };
  });
}

export function setUserStatus(actor: { id: string; name: string }, userId: string, status: "active" | "suspended"): void {
  if (status !== "active" && status !== "suspended") throw new AppError("INVALID_STATUS", "Status pengguna tidak dikenal.");
  if (actor.id === userId) throw new AppError("CANNOT_MODIFY_SELF", "Anda tidak dapat mengubah status akun sendiri.");
  transaction((db) => {
    const user = getOne<User>(db, "SELECT * FROM users WHERE id = ? AND deletedAt IS NULL", userId);
    if (!user) throw new AppError("USER_NOT_FOUND", "Pengguna tidak ditemukan.", 404);
    if (user.role === "admin") throw new AppError("CANNOT_MODIFY_ADMIN", "Akun admin tidak dapat diubah statusnya.");
    if (user.status === status) return;
    const nowIso = new Date().toISOString();
    db.prepare("UPDATE users SET status = ?, updatedAt = ? WHERE id = ?").run(status, nowIso, userId);
    if (status === "suspended") db.prepare("DELETE FROM sessions WHERE userId = ?").run(userId);
    writeAudit(db, {
      actorId: actor.id,
      actorName: actor.name,
      action: status === "suspended" ? "pengguna_ditangguhkan" : "pengguna_diaktifkan",
      targetType: "user",
      targetId: userId,
      detail: `${user.email} -> ${status}`,
      createdAt: nowIso,
    });
  });
}

/** Soft delete + anonimisasi. Saldo & poin harus sudah 0 agar tidak ada dana hangus. */
export function deleteUser(actor: { id: string; name: string }, userId: string): void {
  if (actor.id === userId) throw new AppError("CANNOT_MODIFY_SELF", "Anda tidak dapat menghapus akun sendiri.");
  transaction((db) => {
    const user = getOne<User>(db, "SELECT * FROM users WHERE id = ? AND deletedAt IS NULL", userId);
    if (!user) throw new AppError("USER_NOT_FOUND", "Pengguna tidak ditemukan.", 404);
    if (user.role === "admin") throw new AppError("CANNOT_MODIFY_ADMIN", "Akun admin tidak dapat dihapus.");
    if (user.balance > 0 || user.points > 0) {
      throw new AppError("BALANCE_NOT_ZERO", "Saldo dan poin pengguna harus 0 sebelum akun dihapus. Sesuaikan terlebih dahulu.");
    }
    const nowIso = new Date().toISOString();
    db.prepare(
      `UPDATE users SET status = 'deleted', deletedAt = ?, email = ?, passwordHash = NULL, googleId = NULL,
         name = 'Pengguna Dihapus', phone = '', address = '', avatarUrl = NULL, storePhoto = NULL, storeCover = NULL,
         qrisUrl = NULL, isClosed = 1, updatedAt = ? WHERE id = ?`,
    ).run(nowIso, `deleted+${userId}@terasusaha.id`, nowIso, userId);
    db.prepare("DELETE FROM sessions WHERE userId = ?").run(userId);
    db.prepare("DELETE FROM cart_items WHERE userId = ?").run(userId);
    db.prepare(
      "UPDATE products SET removedAt = ?, status = 'Nonaktif', isHighlighted = 0, promotionExpiresAt = NULL, updatedAt = ? WHERE mitraId = ? AND removedAt IS NULL",
    ).run(nowIso, nowIso, userId);
    writeAudit(db, {
      actorId: actor.id,
      actorName: actor.name,
      action: "pengguna_dihapus",
      targetType: "user",
      targetId: userId,
      detail: `Akun ${user.email} dihapus & dianonimkan`,
      createdAt: nowIso,
    });
  });
}

export interface AdminMitraRow {
  id: string;
  name: string;
  email: string;
  phone: string;
  storeName: string;
  locationText: string;
  plan: string;
  isClosed: number;
  productCount: number;
  revenue: number;
  adminFee: number;
  balance: number;
  createdAt: string;
}

export function listAdminMitras(): AdminMitraRow[] {
  const db = getDb();
  const now = new Date();
  return getAll<User & { productCount: number }>(
    db,
    `SELECT u.*, (SELECT COUNT(*) FROM products p WHERE p.mitraId = u.id AND p.removedAt IS NULL) AS productCount
     FROM users u WHERE u.role = 'mitra' AND u.deletedAt IS NULL ORDER BY u.createdAt DESC`,
  ).map((u) => {
    const totals = getOne<{ revenue: number; fee: number }>(
      db,
      "SELECT COALESCE(SUM(totalPrice), 0) AS revenue, COALESCE(SUM(adminFeeTotal), 0) AS fee FROM orders WHERE mitraId = ? AND status = 'selesai'",
      u.id,
    );
    return {
      id: u.id,
      name: u.name,
      email: u.email,
      phone: u.phone,
      storeName: u.storeName ?? "-",
      locationText: u.locationText ?? "-",
      plan: getEffectivePlan(u, now),
      isClosed: u.isClosed,
      productCount: Number(u.productCount ?? 0),
      revenue: Number(totals?.revenue ?? 0),
      adminFee: Number(totals?.fee ?? 0),
      balance: u.balance,
      createdAt: u.createdAt,
    };
  });
}

export type AdminProduct = ProductView & { storeStatus?: string };

export function listAdminProducts(q?: string): (Product & { categoryName: string; storeName: string | null; soldCount: number })[] {
  const db = getDb();
  const where = ["p.removedAt IS NULL"];
  const params: string[] = [];
  if (q?.trim()) {
    where.push("(p.name LIKE ? OR c.name LIKE ? OR u.storeName LIKE ?)");
    const like = `%${q.trim()}%`;
    params.push(like, like, like);
  }
  return getAll<Product & { categoryName: string; storeName: string | null; soldCount: number }>(
    db,
    `SELECT p.*, c.name AS categoryName, u.storeName AS storeName,
       (SELECT COALESCE(SUM(oi.qty), 0) FROM order_items oi JOIN orders o ON o.id = oi.orderId
        WHERE oi.productId = p.id AND o.status = 'selesai') AS soldCount
     FROM products p JOIN categories c ON c.id = p.categoryId JOIN users u ON u.id = p.mitraId
     WHERE ${where.join(" AND ")} ORDER BY p.createdAt DESC LIMIT 400`,
    ...params,
  ).map((row) => ({ ...row, soldCount: Number(row.soldCount ?? 0) }));
}

export function moderateProduct(
  actor: { id: string; name: string },
  productId: string,
  action: "highlight" | "unhighlight" | "deactivate" | "activate" | "remove",
): void {
  transaction((db) => {
    const product = getOne<Product>(db, "SELECT * FROM products WHERE id = ? AND removedAt IS NULL", productId);
    if (!product) throw new AppError("PRODUCT_NOT_FOUND", "Produk tidak ditemukan.", 404);
    const nowIso = new Date().toISOString();
    let detail = "";
    if (action === "highlight") {
      db.prepare("UPDATE products SET isHighlighted = 1, promotionExpiresAt = NULL, updatedAt = ? WHERE id = ?").run(nowIso, productId);
      detail = `Promosi ${product.name} diaktifkan admin`;
    } else if (action === "unhighlight") {
      db.prepare("UPDATE products SET isHighlighted = 0, promotionExpiresAt = NULL, updatedAt = ? WHERE id = ?").run(nowIso, productId);
      detail = `Promosi ${product.name} dicabut admin`;
    } else if (action === "deactivate") {
      db.prepare(
        "UPDATE products SET status = 'Nonaktif', isHighlighted = 0, promotionExpiresAt = NULL, updatedAt = ? WHERE id = ?",
      ).run(nowIso, productId);
      detail = `Produk ${product.name} dinonaktifkan admin`;
    } else if (action === "activate") {
      db.prepare("UPDATE products SET status = ?, updatedAt = ? WHERE id = ?").run(
        product.stock > 0 ? "Tersedia" : "Habis",
        nowIso,
        productId,
      );
      detail = `Produk ${product.name} diaktifkan admin`;
    } else {
      db.prepare(
        "UPDATE products SET removedAt = ?, status = 'Nonaktif', isHighlighted = 0, promotionExpiresAt = NULL, updatedAt = ? WHERE id = ?",
      ).run(nowIso, nowIso, productId);
      db.prepare("DELETE FROM cart_items WHERE productId = ?").run(productId);
      detail = `Produk ${product.name} dihapus admin (soft delete)`;
    }
    writeAudit(db, {
      actorId: actor.id,
      actorName: actor.name,
      action: `produk_${action}`,
      targetType: "product",
      targetId: productId,
      detail,
      createdAt: nowIso,
    });
  });
}

/* ------------------------------------------------------------------ kategori */
export interface SaveCategoryInput {
  id?: string | null;
  name: string;
  slug?: string;
  description: string;
  icon: string;
  sortOrder: number;
  isActive: boolean;
}

export function saveCategory(actor: { id: string; name: string }, input: SaveCategoryInput): Category {
  const name = input.name.trim();
  if (name.length < 2) throw new AppError("INVALID_NAME", "Nama kategori minimal 2 karakter.");
  const slug = slugify(input.slug?.trim() || name);
  if (!slug) throw new AppError("INVALID_SLUG", "Slug kategori tidak valid.");
  return transaction((db) => {
    const existingSlug = getOne<Category>(db, "SELECT * FROM categories WHERE slug = ?", slug);
    if (existingSlug && existingSlug.id !== input.id) throw new AppError("SLUG_TAKEN", "Slug kategori sudah dipakai.");
    const nowIso = new Date().toISOString();
    let id = input.id ?? "";
    if (input.id) {
      const existing = getOne<Category>(db, "SELECT * FROM categories WHERE id = ?", input.id);
      if (!existing) throw new AppError("CATEGORY_NOT_FOUND", "Kategori tidak ditemukan.", 404);
      db.prepare(
        "UPDATE categories SET name = ?, slug = ?, description = ?, icon = ?, sortOrder = ?, isActive = ? WHERE id = ?",
      ).run(name, slug, input.description.trim(), input.icon.trim() || "UtensilsCrossed", Math.floor(input.sortOrder) || 0, input.isActive ? 1 : 0, input.id);
    } else {
      id = newId("cat");
      db.prepare(
        "INSERT INTO categories (id, name, slug, description, icon, sortOrder, isActive, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      ).run(id, name, slug, input.description.trim(), input.icon.trim() || "UtensilsCrossed", Math.floor(input.sortOrder) || 0, input.isActive ? 1 : 0, nowIso);
    }
    writeAudit(db, {
      actorId: actor.id,
      actorName: actor.name,
      action: input.id ? "kategori_diperbarui" : "kategori_dibuat",
      targetType: "category",
      targetId: id,
      detail: name,
      createdAt: nowIso,
    });
    return getOne<Category>(db, "SELECT * FROM categories WHERE id = ?", id)!;
  });
}

export function deleteCategory(actor: { id: string; name: string }, categoryId: string): void {
  transaction((db) => {
    const category = getOne<Category>(db, "SELECT * FROM categories WHERE id = ?", categoryId);
    if (!category) throw new AppError("CATEGORY_NOT_FOUND", "Kategori tidak ditemukan.", 404);
    const used = getOne<{ c: number }>(db, "SELECT COUNT(*) AS c FROM products WHERE categoryId = ? AND removedAt IS NULL", categoryId);
    if ((used?.c ?? 0) > 0) {
      throw new AppError("CATEGORY_IN_USE", `Kategori masih dipakai ${used?.c} produk. Pindahkan produk atau nonaktifkan kategori saja.`);
    }
    db.prepare("DELETE FROM categories WHERE id = ?").run(categoryId);
    writeAudit(db, {
      actorId: actor.id,
      actorName: actor.name,
      action: "kategori_dihapus",
      targetType: "category",
      targetId: categoryId,
      detail: category.name,
    });
  });
}

/* -------------------------------------------------------------------- banner */
export interface SaveBannerInput {
  id?: string | null;
  title: string;
  subtitle: string;
  imageUrl: string;
  linkUrl: string;
  slot: number;
  isActive: boolean;
  startsAt?: string | null;
  endsAt?: string | null;
}

export function saveBanner(actor: { id: string; name: string }, input: SaveBannerInput): Banner {
  const title = input.title.trim();
  if (title.length < 2) throw new AppError("INVALID_TITLE", "Judul banner minimal 2 karakter.");
  const imageUrl = input.imageUrl.trim();
  const linkUrl = input.linkUrl.trim() || "/explore";
  if (!imageUrl.startsWith("/") && !imageUrl.startsWith("https://")) throw new AppError("INVALID_IMAGE", "Gambar banner wajib diunggah atau berupa URL https.");
  if (!linkUrl.startsWith("/") && !linkUrl.startsWith("https://")) throw new AppError("INVALID_LINK", "Tautan banner harus path internal atau https.");
  if (input.startsAt && input.endsAt && new Date(input.startsAt) > new Date(input.endsAt)) {
    throw new AppError("INVALID_PERIOD", "Tanggal mulai harus sebelum tanggal berakhir.");
  }
  return transaction((db) => {
    const nowIso = new Date().toISOString();
    const startsAt = input.startsAt ? new Date(input.startsAt).toISOString() : null;
    const endsAt = input.endsAt ? new Date(input.endsAt).toISOString() : null;
    const slot = Math.max(1, Math.min(20, Math.floor(input.slot) || 1));
    let id = input.id ?? "";
    if (input.id) {
      const existing = getOne<Banner>(db, "SELECT * FROM banners WHERE id = ?", input.id);
      if (!existing) throw new AppError("BANNER_NOT_FOUND", "Banner tidak ditemukan.", 404);
      db.prepare(
        "UPDATE banners SET title = ?, subtitle = ?, imageUrl = ?, linkUrl = ?, slot = ?, isActive = ?, startsAt = ?, endsAt = ?, updatedAt = ? WHERE id = ?",
      ).run(title, input.subtitle.trim(), imageUrl, linkUrl, slot, input.isActive ? 1 : 0, startsAt, endsAt, nowIso, input.id);
    } else {
      id = newId("bnr");
      db.prepare(
        "INSERT INTO banners (id, title, subtitle, imageUrl, linkUrl, slot, isActive, startsAt, endsAt, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      ).run(id, title, input.subtitle.trim(), imageUrl, linkUrl, slot, input.isActive ? 1 : 0, startsAt, endsAt, nowIso, nowIso);
    }
    writeAudit(db, {
      actorId: actor.id,
      actorName: actor.name,
      action: input.id ? "banner_diperbarui" : "banner_dibuat",
      targetType: "banner",
      targetId: id,
      detail: title,
      createdAt: nowIso,
    });
    return getOne<Banner>(db, "SELECT * FROM banners WHERE id = ?", id)!;
  });
}

export function deleteBanner(actor: { id: string; name: string }, bannerId: string): void {
  transaction((db) => {
    const banner = getOne<Banner>(db, "SELECT * FROM banners WHERE id = ?", bannerId);
    if (!banner) throw new AppError("BANNER_NOT_FOUND", "Banner tidak ditemukan.", 404);
    db.prepare("DELETE FROM banners WHERE id = ?").run(bannerId);
    writeAudit(db, {
      actorId: actor.id,
      actorName: actor.name,
      action: "banner_dihapus",
      targetType: "banner",
      targetId: bannerId,
      detail: banner.title,
    });
  });
}

export function listAllBanners(): Banner[] {
  return getAll<Banner>(getDb(), "SELECT * FROM banners ORDER BY slot ASC, createdAt DESC");
}

/* ------------------------------------------------------- reset password & audit */
export function listPasswordResetRequests(): PasswordResetRequest[] {
  return getAll<PasswordResetRequest>(
    getDb(),
    `SELECT r.*, u.name AS userName FROM password_reset_requests r JOIN users u ON u.id = r.userId
     ORDER BY CASE WHEN r.status = 'menunggu' THEN 0 ELSE 1 END, r.createdAt DESC LIMIT 100`,
  );
}

export function getAuditLogs(limit = 100): AuditLog[] {
  return getAll<AuditLog>(getDb(), "SELECT * FROM audit_logs ORDER BY createdAt DESC, rowid DESC LIMIT ?", limit);
}

export function getSystemStatus() {
  const db = getDb();
  const tables = ["users", "products", "orders", "topups", "memberships", "banners", "audit_logs"];
  const counts: Record<string, number> = {};
  for (const table of tables) {
    counts[table] = Number((getOne<{ c: number }>(db, `SELECT COUNT(*) AS c FROM ${table}`) ?? { c: 0 }).c);
  }
  return {
    appName: BUSINESS.brand.name,
    nodeVersion: process.version,
    maintenance: getMaintenanceInfo(),
    counts,
    integrations: {
      database: { active: true, label: "SQLite lokal (node:sqlite)", note: "Aktif" },
      storage: {
        active: Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY),
        label: "Penyimpanan unggahan",
        note: process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY ? "Supabase Storage" : "Disk lokal (data/uploads)",
      },
      googleOAuth: {
        active: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
        label: "Login Google",
        note: process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET ? "Terkonfigurasi" : "Belum dikonfigurasi",
      },
      gemini: {
        active: Boolean(process.env.GEMINI_API_KEY),
        label: "AI Koki (Gemini)",
        note: process.env.GEMINI_API_KEY ? `Aktif (${process.env.GEMINI_MODEL || "gemini-2.5-flash"})` : "Belum dikonfigurasi",
      },
      email: { active: false, label: "Layanan email", note: "Belum dikonfigurasi - reset password diproses admin" },
      nominatim: { active: true, label: "Pencarian lokasi (OpenStreetMap Nominatim)", note: "Aktif dengan rate limit" },
    },
  };
}
