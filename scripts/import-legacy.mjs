#!/usr/bin/env node
/**
 * Mengimpor data export LarisinYuk (Firestore collections users/products/orders/topups)
 * ke database SQLite TerasUsaha.
 *
 * Pemakaian:
 *   node scripts/import-legacy.mjs <path-export> [--with-suspended-users]
 *
 * <path-export> boleh berupa:
 *   - folder berisi users.json, products.json, orders.json, topups.json
 *   - satu file JSON berisi { "users": [...], "products": [...], "orders": [...], "topups": [...] }
 *
 * Bentuk tiap elemen array boleh berupa dokumen langsung (punya id) atau bungkus { id, data }.
 *
 * Penting:
 * - Database harus KOSONG (belum ada pengguna). Jalankan `npm run db:reset` terlebih dahulu.
 * - Password Firebase lama (field "password" plaintext atau hash Firebase Auth) TIDAK dapat
 *   dimigrasikan. Semua akun hasil impor ber-passwordHash null sehingga harus mengatur ulang
 *   password: pengguna memakai "Lupa password" (permintaan ditangani admin di /admin/users),
 *   atau admin menyetel password langsung dari halaman tersebut.
 * - Gambar berupa data URL base64 (bukti transfer, foto produk/toko lama) tidak disimpan ke
 *   database. Produk memakai placeholder; bukti pembayaran lama dilewati dan dihitung di laporan.
 * - Status pesanan/top up dipetakan dari label lama ke status baru. Nilai tak dikenal dilewati
 *   dan dilaporkan agar dapat ditinjau manual.
 * - Saldo & poin pengguna disalin apa adanya. Top up berstatus "Selesai" TIDAK dikreditkan lagi
 *   ke saldo (di LarisinYuk saldo sudah ditambahkan saat disetujui).
 */
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const root = process.cwd();
const dbPath = process.env.DATABASE_PATH?.trim() || path.join(root, "data", "terasusaha.db");

const defaultCategories = [
  { name: "Makanan Berat", slug: "makanan-berat", icon: "UtensilsCrossed", description: "Nasi, mie, sate, dan hidangan kenyang lainnya.", sortOrder: 1 },
  { name: "Snack & Jajanan", slug: "snack-jajanan", icon: "Cookie", description: "Gorengan, kue basah, dan camilan hangat.", sortOrder: 2 },
  { name: "Minuman", slug: "minuman", icon: "Coffee", description: "Kopi, teh, jus, dan minuman segar.", sortOrder: 3 },
  { name: "Kue & Roti", slug: "kue-roti", icon: "CakeSlice", description: "Roti, donat, martabak manis, dan kue rumahan.", sortOrder: 4 },
  { name: "Sayur & Bahan Segar", slug: "sayur-bahan-segar", icon: "Leaf", description: "Sayur, buah, dan bahan masakan segar harian.", sortOrder: 5 },
];

const ORDER_STATUS_MAP = {
  "Menunggu Pembayaran": "menunggu_pembayaran",
  "Sedang Dikemas": "diproses",
  "Sedang Dikirim": "siap",
  Selesai: "selesai",
  "Dibatalkan Otomatis (Timeout 30 Menit)": "dibatalkan",
  Dibatalkan: "dibatalkan",
  Ditolak: "ditolak",
  menunggu_pembayaran: "menunggu_pembayaran",
  menunggu_verifikasi: "menunggu_verifikasi",
  diproses: "diproses",
  siap: "siap",
  selesai: "selesai",
  dibatalkan: "dibatalkan",
  ditolak: "ditolak",
};

const TOPUP_STATUS_MAP = {
  "Menunggu Pembayaran": "menunggu_pembayaran",
  "Sedang Diproses / Diverifikasi Admin": "menunggu_verifikasi",
  Selesai: "disetujui",
  Disetujui: "disetujui",
  Ditolak: "ditolak",
  Kedaluwarsa: "kedaluwarsa",
  menunggu_pembayaran: "menunggu_pembayaran",
  menunggu_verifikasi: "menunggu_verifikasi",
  disetujui: "disetujui",
  ditolak: "ditolak",
  kedaluwarsa: "kedaluwarsa",
};

const ROLE_MAP = { admin: "admin", mitra: "mitra", user: "customer", pembeli: "customer", customer: "customer" };

function fail(message) {
  console.error(`\n[GAGAL] ${message}`);
  process.exit(1);
}

function toInt(value, fallback = 0) {
  const n = typeof value === "number" ? value : Number(String(value ?? "").replace(/[^\d.-]/g, ""));
  return Number.isFinite(n) ? Math.round(n) : fallback;
}

function toNonNegativeInt(value, fallback = 0) {
  return Math.max(0, toInt(value, fallback));
}

function toBit(value) {
  return value === true || value === 1 || value === "1" || value === "true" ? 1 : 0;
}

function toIso(value, fallback) {
  if (!value) return fallback;
  if (typeof value === "object" && typeof value.toDate === "function") return value.toDate().toISOString();
  if (typeof value === "object" && typeof value._seconds === "number") return new Date(value._seconds * 1000).toISOString();
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? fallback : d.toISOString();
}

function cleanText(value, max = 500) {
  if (value === null || value === undefined) return "";
  return String(value).trim().slice(0, max);
}

function isStoredUrl(value) {
  if (typeof value !== "string") return false;
  const v = value.trim();
  return v.startsWith("/") || v.startsWith("https://") || v.startsWith("http://");
}

function readJsonFile(file) {
  let text = fs.readFileSync(file, "utf8");
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  return JSON.parse(text);
}

function unwrap(entry, index, prefix) {
  if (!entry || typeof entry !== "object") return null;
  const data = entry.data && typeof entry.data === "object" && !Array.isArray(entry.data) ? entry.data : entry;
  const id = cleanText(entry.id ?? data.id ?? data.uid ?? `${prefix}_${index + 1}`, 120);
  return { id, data };
}

function loadCollections(target) {
  const stat = fs.statSync(target);
  const empty = [];
  if (stat.isDirectory()) {
    const read = (name) => {
      const file = path.join(target, `${name}.json`);
      return fs.existsSync(file) ? readJsonFile(file) : [];
    };
    return { users: read("users"), products: read("products"), orders: read("orders"), topups: read("topups") };
  }
  const parsed = readJsonFile(target);
  if (Array.isArray(parsed)) fail("File JSON harus berisi objek { users, products, orders, topups }, bukan array tunggal.");
  return {
    users: parsed.users ?? empty,
    products: parsed.products ?? empty,
    orders: parsed.orders ?? empty,
    topups: parsed.topups ?? empty,
  };
}

function main() {
  const args = process.argv.slice(2);
  const target = args.find((a) => !a.startsWith("--"));
  const allowSuspended = args.includes("--with-suspended-users");
  if (!target) {
    fail("Sebutkan path folder atau file JSON hasil export LarisinYuk.\nContoh: node scripts/import-legacy.mjs ./legacy-export");
  }
  const source = path.resolve(root, target);
  if (!fs.existsSync(source)) fail(`Path tidak ditemukan: ${source}`);
  if (dbPath === ":memory:") fail("DATABASE_PATH=:memory: tidak didukung untuk impor.");

  const collections = loadCollections(source);

  // Siapkan database & skema.
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const schemaFile = path.join(root, "src", "lib", "db", "schema.sql");
  if (!fs.existsSync(schemaFile)) fail(`Skema tidak ditemukan: ${schemaFile}`);
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA busy_timeout = 5000;");
  try {
    db.exec("PRAGMA journal_mode = WAL;");
  } catch {
    // sebagian filesystem tidak mendukung WAL
  }
  db.exec(fs.readFileSync(schemaFile, "utf8"));

  const existingUsers = db.prepare("SELECT COUNT(*) AS c FROM users").get().c;
  if (existingUsers > 0) {
    db.close();
    fail(
      `Database ${dbPath} sudah berisi ${existingUsers} pengguna. Impor hanya dapat dilakukan ke database kosong.\n` +
        "Jalankan `npm run db:reset` terlebih dahulu, lalu ulangi impor sebelum membuka aplikasi.",
    );
  }

  const nowIso = new Date().toISOString();
  const summary = {
    users: { imported: 0, skipped: 0, needPasswordReset: 0 },
    products: { imported: 0, skipped: 0, base64ImagesDropped: 0 },
    orders: { imported: 0, skipped: 0, items: 0, base64ProofsDropped: 0, unknownStatuses: [] },
    topups: { imported: 0, skipped: 0, base64ProofsDropped: 0, unknownStatuses: [] },
    warnings: [],
  };

  // 1. Pastikan kategori bawaan ada.
  const categoryIdByKey = new Map();
  const existingCats = db.prepare("SELECT id, name, slug FROM categories").all();
  for (const cat of existingCats) {
    categoryIdByKey.set(cat.slug.toLowerCase(), cat.id);
    categoryIdByKey.set(cat.name.toLowerCase(), cat.id);
  }
  for (const cat of defaultCategories) {
    const id = `cat_${cat.slug.replace(/-/g, "_")}`;
    if (!categoryIdByKey.has(cat.slug)) {
      db.prepare(
        `INSERT INTO categories (id, name, slug, description, icon, sortOrder, isActive, createdAt)
         VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
      ).run(id, cat.name, cat.slug, cat.description, cat.icon, cat.sortOrder, nowIso);
      categoryIdByKey.set(cat.slug, id);
      categoryIdByKey.set(cat.name.toLowerCase(), id);
    }
  }
  const defaultCategoryId = categoryIdByKey.get("makanan-berat") ?? existingCats[0]?.id;
  if (!defaultCategoryId) fail("Tidak ada kategori yang tersedia untuk produk impor.");

  const insertUser = db.prepare(
    `INSERT INTO users (id, email, passwordHash, googleId, name, phone, address, role, status, avatarUrl,
       storeName, storeDesc, storePhoto, storeCover, locationText, lat, lon, isClosed, openTime, closeTime,
       danaNumber, gopayNumber, bankAccount, qrisUrl, balance, points, isPlus, plusExpiresAt, isGo, goExpiresAt,
       bonusBannerSlots, bonusPlusGoSlots, aiUsageDate, aiUsageCount, createdAt, updatedAt, deletedAt)
     VALUES (?, ?, NULL, NULL, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 0, ?, ?, NULL)`,
  );
  const insertProduct = db.prepare(
    `INSERT INTO products (id, mitraId, categoryId, name, description, price, stock, status, imageUrl, isHighlighted,
       promotionExpiresAt, removedAt, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)`,
  );
  const insertOrder = db.prepare(
    `INSERT INTO orders (id, orderNumber, userId, mitraId, storeName, userName, userPhone, deliveryType, deliveryAddress,
       subtotal, discount, pointsUsed, totalPrice, status, paymentMethod, paymentProofUrl, paymentVerified,
       paymentVerifiedAt, pointsAwarded, adminFeeTotal, note, createdAt, updatedAt, expiresAt, paidAt, completedAt, cancelledAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'Diantarkan', ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const insertOrderItem = db.prepare("INSERT INTO order_items (id, orderId, productId, name, price, qty) VALUES (?, ?, ?, ?, ?, ?)");
  const insertOrderEvent = db.prepare(
    `INSERT INTO order_events (id, orderId, actorId, actorName, actorRole, action, fromStatus, toStatus, note, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?, ?)`,
  );
  const insertTopup = db.prepare(
    `INSERT INTO topups (id, userId, amount, proofUrl, status, note, adminNote, reviewedBy, reviewedAt, createdAt, updatedAt, expiresAt)
     VALUES (?, ?, ?, ?, ?, NULL, NULL, NULL, ?, ?, ?, ?)`,
  );
  const insertAudit = db.prepare(
    `INSERT INTO audit_logs (id, actorId, actorName, action, targetType, targetId, detail, createdAt)
     VALUES (?, NULL, 'Impor LarisinYuk', 'impor_legacy', 'system', NULL, ?, ?)`,
  );

  let auditDetail = "";
  db.exec("BEGIN IMMEDIATE");
  try {
    // 2. Pengguna.
    const importedUserIds = new Set();
    const userIdByEmail = new Map();
    collections.users.forEach((raw, index) => {
      const entry = unwrap(raw, index, "usr_legacy");
      if (!entry) {
        summary.users.skipped += 1;
        return;
      }
      const d = entry.data;
      const email = cleanText(d.email, 200).toLowerCase();
      if (!email || !email.includes("@")) {
        summary.users.skipped += 1;
        summary.warnings.push(`Pengguna #${index + 1} (${entry.id}) dilewati: email tidak valid.`);
        return;
      }
      if (importedUserIds.has(entry.id) || userIdByEmail.has(email)) {
        summary.users.skipped += 1;
        summary.warnings.push(`Pengguna ${email} (${entry.id}) dilewati: duplikat.`);
        return;
      }
      const legacyStatus = cleanText(d.status ?? d.accountStatus, 40).toLowerCase();
      if ((legacyStatus === "suspended" || legacyStatus === "banned" || d.isSuspended === true) && !allowSuspended) {
        summary.users.skipped += 1;
        summary.warnings.push(`Pengguna ${email} dilewati: status lama "${legacyStatus || "suspended"}". Jalankan dengan --with-suspended-users untuk tetap mengimpor.`);
        return;
      }
      const role = ROLE_MAP[cleanText(d.role, 20).toLowerCase()] ?? "customer";
      const createdAt = toIso(d.createdAt, nowIso);
      const lat = Number(d.lat);
      const lon = Number(d.lon);
      const qris = d.qrisUrl ?? d.qrisImage;
      const storePhoto = d.storePhoto ?? d.storeImage;

      insertUser.run(
        entry.id,
        email,
        cleanText(d.name ?? d.displayName, 120) || email.split("@")[0],
        cleanText(d.phone, 40),
        cleanText(d.address ?? d.location, 400),
        role,
        "active",
        cleanText(d.storeName, 120) || null,
        cleanText(d.storeDesc ?? d.storeDescription ?? d.desc, 600) || null,
        isStoredUrl(storePhoto) ? storePhoto.trim() : null,
        isStoredUrl(d.storeCover) ? d.storeCover.trim() : null,
        cleanText(d.locationText ?? d.location ?? d.address, 300) || null,
        Number.isFinite(lat) ? lat : null,
        Number.isFinite(lon) ? lon : null,
        toBit(d.isClosed),
        cleanText(d.openTime, 5) || "08:00",
        cleanText(d.closeTime, 5) || "21:00",
        cleanText(d.danaNumber, 60) || null,
        cleanText(d.gopayNumber, 60) || null,
        cleanText(d.bankAccount, 160) || null,
        isStoredUrl(qris) ? qris.trim() : null,
        toNonNegativeInt(d.balance, 0),
        toNonNegativeInt(d.points, 0),
        toBit(d.isPlus),
        toIso(d.plusExpiresAt, null),
        toBit(d.isGo),
        toIso(d.goExpiresAt, null),
        toNonNegativeInt(d.bonusBannerSlots, 0),
        toNonNegativeInt(d.bonusPlusGoSlots, 0),
        createdAt,
        toIso(d.updatedAt, createdAt),
      );
      importedUserIds.add(entry.id);
      userIdByEmail.set(email, entry.id);
      summary.users.imported += 1;
      summary.users.needPasswordReset += 1;
    });

    // 3. Produk (hanya milik mitra yang berhasil diimpor).
    const importedProductIds = new Set();
    const placeholderProduct = "/images/placeholder-food.svg";
    collections.products.forEach((raw, index) => {
      const entry = unwrap(raw, index, "prd_legacy");
      if (!entry) {
        summary.products.skipped += 1;
        return;
      }
      const d = entry.data;
      const mitraId = cleanText(d.mitraId ?? d.ownerId ?? d.userId, 120);
      if (!importedUserIds.has(mitraId)) {
        summary.products.skipped += 1;
        summary.warnings.push(`Produk #${index + 1} (${entry.id}) dilewati: mitra "${mitraId || "-"}" tidak ditemukan di data pengguna.`);
        return;
      }
      if (importedProductIds.has(entry.id)) {
        summary.products.skipped += 1;
        return;
      }
      const categoryKey = cleanText(d.categoryId ?? d.category ?? d.categoryName, 80).toLowerCase();
      const categoryId = categoryIdByKey.get(categoryKey) ?? defaultCategoryId;
      const image = d.imageUrl ?? d.image ?? d.photo;
      let imageUrl = placeholderProduct;
      if (isStoredUrl(image)) imageUrl = image.trim();
      else if (typeof image === "string" && image.startsWith("data:")) summary.products.base64ImagesDropped += 1;

      const rawStatus = cleanText(d.status, 20);
      const stock = toNonNegativeInt(d.stock, 0);
      const status = rawStatus === "Nonaktif" ? "Nonaktif" : stock <= 0 || rawStatus === "Habis" ? "Habis" : "Tersedia";
      const createdAt = toIso(d.createdAt, nowIso);
      const highlighted = toBit(d.isHighlighted);

      insertProduct.run(
        entry.id,
        mitraId,
        categoryId,
        cleanText(d.name, 140) || "Produk Tanpa Nama",
        cleanText(d.description ?? d.desc, 1000),
        Math.max(0, toInt(d.price, 0)),
        stock,
        status,
        imageUrl,
        highlighted,
        highlighted ? toIso(d.promotionExpiresAt, null) : null,
        createdAt,
        toIso(d.updatedAt, createdAt),
      );
      importedProductIds.add(entry.id);
      summary.products.imported += 1;
    });

    const fallbackPlaceholder = "/images/proof-placeholder.svg";

    // 4. Pesanan.
    const importedOrderIds = new Set();
    const numberOf = (d) => {
      const legacyId = cleanText(d.orderNumber ?? d.id, 60);
      if (legacyId.startsWith("TU-")) return legacyId;
      const created = new Date(toIso(d.createdAt, nowIso));
      const y = String(created.getFullYear()).slice(-2);
      const m = String(created.getMonth() + 1).padStart(2, "0");
      const day = String(created.getDate()).padStart(2, "0");
      return `TU-${y}${m}${day}-L${String(importedOrderIds.size + 1).padStart(3, "0")}`;
    };

    collections.orders.forEach((raw, index) => {
      const entry = unwrap(raw, index, "ord_legacy");
      if (!entry) {
        summary.orders.skipped += 1;
        return;
      }
      const d = entry.data;
      const legacyStatus = cleanText(d.status, 80);
      const status = ORDER_STATUS_MAP[legacyStatus];
      if (!status) {
        summary.orders.skipped += 1;
        summary.orders.unknownStatuses.push(legacyStatus || "(kosong)");
        return;
      }
      const userId = cleanText(d.userId ?? d.buyerId, 120);
      const mitraId = cleanText(d.mitraId ?? d.sellerId, 120);
      if (!importedUserIds.has(userId) || !importedUserIds.has(mitraId)) {
        summary.orders.skipped += 1;
        summary.warnings.push(`Pesanan #${index + 1} (${entry.id}) dilewati: pembeli/mitra tidak ditemukan (${userId || "-"} / ${mitraId || "-"}).`);
        return;
      }
      if (importedOrderIds.has(entry.id)) {
        summary.orders.skipped += 1;
        return;
      }
      const rawItems = Array.isArray(d.items) ? d.items : [];
      const items = rawItems
        .map((it) => ({
          productId: cleanText(it?.productId ?? it?.id, 120) || "produk_lama",
          name: cleanText(it?.name, 140) || "Item",
          price: Math.max(0, toInt(it?.price, 0)),
          qty: Math.max(1, toInt(it?.qty, 1)),
        }))
        .filter((it) => it.qty > 0);
      if (items.length === 0) {
        summary.orders.skipped += 1;
        summary.warnings.push(`Pesanan ${entry.id} dilewati: tidak memiliki item.`);
        return;
      }
      const subtotal = items.reduce((s, it) => s + it.price * it.qty, 0);
      const legacyTotal = toInt(d.totalPrice, subtotal);
      const totalPrice = Math.max(0, Math.min(legacyTotal, subtotal));
      const discount = Math.max(0, subtotal - totalPrice);
      const proofImage = typeof d.paymentProofImage === "string" ? d.paymentProofImage.trim() : "";
      const paidWithSaldo =
        cleanText(d.paymentMethod, 20) === "saldo" || proofImage.startsWith("[Dibayar Instan") || proofImage.startsWith("[Dibayar via Saldo");
      const paymentMethod = paidWithSaldo ? "saldo" : "transfer";
      const verified = paidWithSaldo || d.paymentProofChecked === true || toBit(d.paymentVerified) === 1;
      let proofUrl = null;
      if (paidWithSaldo) proofUrl = "[Dibayar via Saldo TerasUsaha]";
      else if (isStoredUrl(proofImage)) proofUrl = proofImage;
      else if (proofImage.startsWith("data:")) {
        proofUrl = fallbackPlaceholder;
        summary.orders.base64ProofsDropped += 1;
      } else if (proofImage) proofUrl = fallbackPlaceholder;

      const createdAt = toIso(d.createdAt, nowIso);
      const final = status === "selesai" || status === "dibatalkan" || status === "ditolak";
      const completedAt = status === "selesai" ? toIso(d.completedAt, createdAt) : null;
      const cancelledAt = status === "dibatalkan" || status === "ditolak" ? toIso(d.cancelledAt, createdAt) : null;
      const expiresAt = paymentMethod === "transfer" ? toIso(d.expiresAt, new Date(new Date(createdAt).getTime() + 30 * 60_000).toISOString()) : null;
      const orderNumber = numberOf({ ...d, id: entry.id });

      insertOrder.run(
        entry.id,
        orderNumber,
        userId,
        mitraId,
        cleanText(d.storeName, 140) || "Toko Mitra",
        cleanText(d.userName, 120) || "Pelanggan",
        cleanText(d.userPhone, 40),
        cleanText(d.deliveryAddress ?? d.address, 400),
        subtotal,
        discount,
        totalPrice,
        status,
        paymentMethod,
        proofUrl,
        verified ? 1 : 0,
        verified ? createdAt : null,
        status === "selesai" ? 1 : 0,
        cleanText(d.note, 300) || null,
        createdAt,
        completedAt ?? cancelledAt ?? createdAt,
        expiresAt,
        verified ? createdAt : null,
        completedAt,
        cancelledAt,
      );
      items.forEach((it, itemIndex) => {
        insertOrderItem.run(`${entry.id}_it${itemIndex + 1}`.slice(0, 120), entry.id, it.productId, it.name, it.price, it.qty);
        summary.orders.items += 1;
      });
      insertOrderEvent.run(
        `oev_imp_${entry.id}`.slice(0, 120),
        entry.id,
        userId,
        cleanText(d.userName, 120) || "Pelanggan",
        "system",
        "impor_legacy",
        status,
        `Pesanan diimpor dari LarisinYuk dengan status "${legacyStatus || status}"`,
        createdAt,
      );
      importedOrderIds.add(entry.id);
      summary.orders.imported += 1;
    });

    // 5. Top up.
    const importedTopupIds = new Set();
    collections.topups.forEach((raw, index) => {
      const entry = unwrap(raw, index, "top_legacy");
      if (!entry) {
        summary.topups.skipped += 1;
        return;
      }
      const d = entry.data;
      const legacyStatus = cleanText(d.status, 80);
      const status = TOPUP_STATUS_MAP[legacyStatus];
      if (!status) {
        summary.topups.skipped += 1;
        summary.topups.unknownStatuses.push(legacyStatus || "(kosong)");
        return;
      }
      const userId = cleanText(d.userId, 120);
      if (!importedUserIds.has(userId)) {
        summary.topups.skipped += 1;
        summary.warnings.push(`Top up #${index + 1} (${entry.id}) dilewati: pengguna "${userId || "-"}" tidak ditemukan.`);
        return;
      }
      if (importedTopupIds.has(entry.id)) {
        summary.topups.skipped += 1;
        return;
      }
      const amount = toNonNegativeInt(d.amount, 0);
      if (amount <= 0) {
        summary.topups.skipped += 1;
        summary.warnings.push(`Top up ${entry.id} dilewati: nominal tidak valid.`);
        return;
      }
      const proofImage = typeof d.proofImage === "string" ? d.proofImage.trim() : typeof d.proofUrl === "string" ? d.proofUrl.trim() : "";
      let proofUrl = null;
      if (isStoredUrl(proofImage)) proofUrl = proofImage;
      else if (proofImage.startsWith("data:")) {
        proofUrl = fallbackPlaceholder;
        summary.topups.base64ProofsDropped += 1;
      } else if (proofImage) proofUrl = fallbackPlaceholder;

      const createdAt = toIso(d.createdAt, nowIso);
      const expiresAt = toIso(d.expiresAt, new Date(new Date(createdAt).getTime() + 30 * 60_000).toISOString());
      const reviewedAt = status === "disetujui" || status === "ditolak" ? toIso(d.reviewedAt, createdAt) : null;

      insertTopup.run(entry.id, userId, amount, proofUrl, status, reviewedAt, createdAt, reviewedAt ?? createdAt, expiresAt);
      importedTopupIds.add(entry.id);
      summary.topups.imported += 1;
    });

    auditDetail = `Impor LarisinYuk: ${summary.users.imported} pengguna, ${summary.products.imported} produk, ${summary.orders.imported} pesanan, ${summary.topups.imported} top up`;
    insertAudit.run(`aud_imp_${Date.now()}`, auditDetail, nowIso);
    db.exec("COMMIT");
  } catch (error) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // abaikan
    }
    db.close();
    console.error("\n[GAGAL] Impor dibatalkan dan seluruh perubahan di-rollback.");
    console.error(error);
    process.exit(1);
  }

  db.close();

  console.log("\n=== Ringkasan Impor LarisinYuk -> TerasUsaha ===");
  console.log(`Database            : ${dbPath}`);
  console.log(`Pengguna            : ${summary.users.imported} diimpor, ${summary.users.skipped} dilewati`);
  console.log(`  Perlu reset sandi : ${summary.users.needPasswordReset} akun (password Firebase tidak dapat dimigrasikan)`);
  console.log(`Produk              : ${summary.products.imported} diimpor, ${summary.products.skipped} dilewati`);
  if (summary.products.base64ImagesDropped > 0) {
    console.log(`  Gambar base64     : ${summary.products.base64ImagesDropped} foto produk tidak dapat dipindahkan (dipakai placeholder)`);
  }
  console.log(`Pesanan             : ${summary.orders.imported} diimpor (${summary.orders.items} item), ${summary.orders.skipped} dilewati`);
  if (summary.orders.base64ProofsDropped > 0) {
    console.log(`  Bukti base64      : ${summary.orders.base64ProofsDropped} bukti transfer lama memakai placeholder`);
  }
  if (summary.orders.unknownStatuses.length > 0) {
    console.log(`  Status tak dikenal: ${[...new Set(summary.orders.unknownStatuses)].join(", ")} (pesanan terkait dilewati)`);
  }
  console.log(`Top up              : ${summary.topups.imported} diimpor, ${summary.topups.skipped} dilewati`);
  if (summary.topups.base64ProofsDropped > 0) {
    console.log(`  Bukti base64      : ${summary.topups.base64ProofsDropped} bukti top up lama memakai placeholder`);
  }
  if (summary.topups.unknownStatuses.length > 0) {
    console.log(`  Status tak dikenal: ${[...new Set(summary.topups.unknownStatuses)].join(", ")} (top up terkait dilewati)`);
  }
  if (summary.warnings.length > 0) {
    console.log(`\nPeringatan (${summary.warnings.length}):`);
    for (const w of summary.warnings.slice(0, 40)) console.log(`  - ${w}`);
    if (summary.warnings.length > 40) console.log(`  … dan ${summary.warnings.length - 40} peringatan lain.`);
  }
  console.log("\nLangkah berikutnya:");
  console.log("  1. Mulai ulang server, lalu masuk sebagai admin (akun admin lama perlu reset password dulu).");
  console.log("  2. Minta pengguna memakai menu 'Lupa password' atau setel password dari /admin/users.");
  console.log("  3. Periksa /admin/products dan /admin/orders untuk meninjau data hasil impor.");
}

main();
