import type { DatabaseSync } from "node:sqlite";
import { hashPassword } from "@/lib/auth/password";
import { DEFAULT_CATEGORIES } from "@/constants/status";
import { BUSINESS } from "@/config/business";
import { newId } from "@/lib/utils";

type SqlValue = string | number | null;
type Row = Record<string, SqlValue>;

/**
 * Data demo TerasUsaha.
 *
 * Seluruh angka (saldo, poin, omzet, biaya admin) dihasilkan secara konsisten
 * dari urutan transaksi di bawah  -  tidak ada statistik palsu di dashboard.
 * Akun demo memakai password yang terdokumentasi di README; jangan dipakai di produksi.
 */
export function seedDemo(db: DatabaseSync): void {
  const existing = db.prepare("SELECT COUNT(*) AS c FROM users").get() as { c: number };
  if (existing.c > 0) return;

  db.exec("BEGIN IMMEDIATE");
  try {
    seedAll(db);
    db.exec("COMMIT");
  } catch (error) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // abaikan
    }
    throw error;
  }
}

function insertRow(db: DatabaseSync, table: string, data: Row): void {
  const keys = Object.keys(data);
  const sql = `INSERT INTO ${table} (${keys.map((k) => `"${k}"`).join(", ")}) VALUES (${keys
    .map(() => "?")
    .join(", ")})`;
  db.prepare(sql).run(...keys.map((k) => data[k]));
}

function seedAll(db: DatabaseSync): void {
  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  const ago = (days = 0, hours = 0, minutes = 0) =>
    new Date(now - ((days * 24 + hours) * 60 + minutes) * 60_000).toISOString();
  const later = (days = 0, hours = 0, minutes = 0) =>
    new Date(now + ((days * 24 + hours) * 60 + minutes) * 60_000).toISOString();

  // ------------------------------------------------------------------ helpers
  const addWallet = (
    userId: string,
    type: string,
    amount: number,
    refType: string | null,
    refId: string | null,
    note: string,
    createdAt: string,
  ) => {
    const row = db.prepare("SELECT balance FROM users WHERE id = ?").get(userId) as { balance: number };
    const next = row.balance + amount;
    db.prepare("UPDATE users SET balance = ?, updatedAt = ? WHERE id = ?").run(next, createdAt, userId);
    insertRow(db, "wallet_transactions", {
      id: newId("wtx"),
      userId,
      type,
      amount,
      balanceAfter: next,
      referenceType: refType,
      referenceId: refId,
      note,
      createdAt,
    });
    return next;
  };

  const addPoints = (
    userId: string,
    type: string,
    amount: number,
    refType: string | null,
    refId: string | null,
    note: string,
    createdAt: string,
  ) => {
    const row = db.prepare("SELECT points FROM users WHERE id = ?").get(userId) as { points: number };
    const next = row.points + amount;
    if (next < 0) throw new Error(`Seed poin negatif untuk ${userId}`);
    db.prepare("UPDATE users SET points = ?, updatedAt = ? WHERE id = ?").run(next, createdAt, userId);
    insertRow(db, "point_transactions", {
      id: newId("ptx"),
      userId,
      type,
      amount,
      balanceAfter: next,
      referenceType: refType,
      referenceId: refId,
      note,
      createdAt,
    });
    return next;
  };

  // --------------------------------------------------------------- categories
  const categoryIds = new Map<string, string>();
  DEFAULT_CATEGORIES.forEach((cat, index) => {
    const id = `cat_${cat.slug.replace(/-/g, "_")}`;
    categoryIds.set(cat.slug, id);
    insertRow(db, "categories", {
      id,
      name: cat.name,
      slug: cat.slug,
      description: cat.description,
      icon: cat.icon,
      sortOrder: index + 1,
      isActive: 1,
      createdAt: nowIso,
    });
  });

  // -------------------------------------------------------------------- users
  const userBase = (overrides: Row): Row => ({
    passwordHash: null,
    googleId: null,
    phone: "",
    address: "",
    role: "customer",
    status: "active",
    avatarUrl: null,
    storeName: null,
    storeDesc: null,
    storePhoto: null,
    storeCover: null,
    locationText: null,
    lat: null,
    lon: null,
    isClosed: 0,
    openTime: "08:00",
    closeTime: "21:00",
    danaNumber: null,
    gopayNumber: null,
    bankAccount: null,
    qrisUrl: null,
    balance: 0,
    points: 0,
    isPlus: 0,
    plusExpiresAt: null,
    isGo: 0,
    goExpiresAt: null,
    bonusBannerSlots: 0,
    bonusPlusGoSlots: 0,
    aiUsageDate: null,
    aiUsageCount: 0,
    createdAt: ago(30),
    updatedAt: nowIso,
    deletedAt: null,
    ...overrides,
  });

  const users: Row[] = [
    userBase({
      id: "usr_admin",
      email: "admin@terasusaha.id",
      passwordHash: hashPassword("terasusaha"),
      name: "Admin TerasUsaha",
      phone: "082313222097",
      address: "Kantor Pusat TerasUsaha, Yogyakarta",
      role: "admin",
      storeName: "Pusat Kendali TerasUsaha",
      locationText: "Yogyakarta",
      danaNumber: "082313222097",
      gopayNumber: "082313222097",
      bankAccount: "BCA 1234567890 a.n TerasUsaha",
      qrisUrl: "/images/qris-placeholder.svg",
    }),
    userBase({
      id: "usr_mitra_sari",
      email: "mitra@terasusaha.id",
      passwordHash: hashPassword("Mitra#2026"),
      name: "Ibu Sari Wulandari",
      phone: "081234500001",
      address: "Jl. Malioboro No. 45, Yogyakarta",
      role: "mitra",
      storeName: "Warung Bu Sari",
      storeDesc:
        "Masakan rumahan khas Jogja yang dimasak segar setiap hari. Resep turun-temurun dengan bahan pilihan dari pasar tradisional.",
      storePhoto: "/images/stores/warung-bu-sari.jpg",
      storeCover: "/images/stores/warung-bu-sari.jpg",
      locationText: "Jl. Malioboro No. 45, Yogyakarta",
      lat: -7.7928,
      lon: 110.3659,
      openTime: "08:00",
      closeTime: "21:00",
      danaNumber: "081234500001",
      gopayNumber: "081234500001",
      bankAccount: "BRI 0123456789 a.n Sari Wulandari",
      qrisUrl: "/images/qris-placeholder.svg",
      isPlus: 1,
      plusExpiresAt: later(5),
      createdAt: ago(28),
    }),
    userBase({
      id: "usr_mitra_kopi",
      email: "mitra2@terasusaha.id",
      passwordHash: hashPassword("Mitra#2026"),
      name: "Mas Bayu Pratama",
      phone: "081234500002",
      address: "Jl. Kaliurang Km 5, Sleman",
      role: "mitra",
      storeName: "Kopi & Roti Teras",
      storeDesc:
        "Kedai kopi dan roti rumahan di utara kota. Kopi diseduh dari biji lokal Merapi, roti dipanggang setiap pagi.",
      storePhoto: "/images/stores/kopi-teras.jpg",
      storeCover: "/images/stores/kopi-teras.jpg",
      locationText: "Jl. Kaliurang Km 5, Sleman",
      lat: -7.76,
      lon: 110.385,
      openTime: "07:00",
      closeTime: "22:00",
      danaNumber: "081234500002",
      bankAccount: "Mandiri 9876543210 a.n Bayu Pratama",
      qrisUrl: "/images/qris-placeholder.svg",
      isGo: 1,
      goExpiresAt: later(20),
      createdAt: ago(26),
    }),
    userBase({
      id: "usr_mitra_sayur",
      email: "mitra3@terasusaha.id",
      passwordHash: hashPassword("Mitra#2026"),
      name: "Mbak Rina Lestari",
      phone: "081234500003",
      address: "Pasar Kranggan, Yogyakarta",
      role: "mitra",
      storeName: "Dapur Sayur Segar",
      storeDesc: "Sayur, buah, dan bahan masakan segar langsung dari petani lereng Merapi.",
      storePhoto: "/images/stores/dapur-sayur.jpg",
      storeCover: "/images/stores/dapur-sayur.jpg",
      locationText: "Pasar Kranggan, Yogyakarta",
      lat: -7.7833,
      lon: 110.3667,
      openTime: "05:00",
      closeTime: "17:00",
      danaNumber: "081234500003",
      bankAccount: "BNI 1122334455 a.n Rina Lestari",
      qrisUrl: "/images/qris-placeholder.svg",
      createdAt: ago(22),
    }),
    userBase({
      id: "usr_budi",
      email: "pembeli@terasusaha.id",
      passwordHash: hashPassword("Pembeli#2026"),
      name: "Budi Santoso",
      phone: "081234567801",
      address: "Jl. Kaliurang Km 4, Sleman, Yogyakarta",
      role: "customer",
      createdAt: ago(30),
    }),
    userBase({
      id: "usr_siti",
      email: "pembeli2@terasusaha.id",
      passwordHash: hashPassword("Pembeli#2026"),
      name: "Siti Aminah",
      phone: "081234567802",
      address: "Jl. Gejayan No. 12, Yogyakarta",
      role: "customer",
      createdAt: ago(24),
    }),
  ];
  users.forEach((u) => insertRow(db, "users", u));

  // -------------------------------------------------------------- welcome poin
  addPoints("usr_budi", "registrasi", BUSINESS.points.welcomeCustomer, "user", "usr_budi", "Bonus poin pendaftaran pelanggan", ago(30));
  addPoints("usr_budi", "penyesuaian_admin", 600, "migrasi", "larisinyuk", "Saldo poin migrasi dari LarisinYuk", ago(30, 0, 30));
  addPoints("usr_siti", "registrasi", BUSINESS.points.welcomeCustomer, "user", "usr_siti", "Bonus poin pendaftaran pelanggan", ago(24));
  addPoints("usr_mitra_sari", "registrasi", BUSINESS.points.welcomeMitra, "user", "usr_mitra_sari", "Bonus poin pendaftaran mitra", ago(28));
  addPoints("usr_mitra_sari", "penyesuaian_admin", 300, "migrasi", "larisinyuk", "Saldo poin migrasi dari LarisinYuk", ago(28, 0, 30));
  addPoints("usr_mitra_kopi", "registrasi", BUSINESS.points.welcomeMitra, "user", "usr_mitra_kopi", "Bonus poin pendaftaran mitra", ago(26));
  addPoints("usr_mitra_kopi", "penyesuaian_admin", 150, "migrasi", "larisinyuk", "Saldo poin migrasi dari LarisinYuk", ago(26, 0, 30));
  addPoints("usr_mitra_sayur", "registrasi", BUSINESS.points.welcomeMitra, "user", "usr_mitra_sayur", "Bonus poin pendaftaran mitra", ago(22));

  // ------------------------------------------------------------------ top-ups
  const seedTopup = (opts: {
    id: string;
    userId: string;
    amount: number;
    status: string;
    createdAt: string;
    reviewedAt?: string;
    proofUrl?: string | null;
  }) => {
    const createdMs = new Date(opts.createdAt).getTime();
    insertRow(db, "topups", {
      id: opts.id,
      userId: opts.userId,
      amount: opts.amount,
      proofUrl: opts.proofUrl ?? null,
      status: opts.status,
      note: null,
      adminNote: null,
      createdAt: opts.createdAt,
      updatedAt: opts.reviewedAt ?? opts.createdAt,
      expiresAt: new Date(createdMs + BUSINESS.topupExpiryMinutes * 60_000).toISOString(),
      reviewedBy: opts.status === "disetujui" ? "usr_admin" : null,
      reviewedAt: opts.reviewedAt ?? null,
    });
    if (opts.status === "disetujui") {
      addWallet(opts.userId, "topup", opts.amount, "topup", opts.id, `Top up TerasPay #${opts.id} disetujui`, opts.reviewedAt ?? opts.createdAt);
    }
  };

  seedTopup({ id: "top_seed_budi_1", userId: "usr_budi", amount: 250_000, status: "disetujui", createdAt: ago(20), reviewedAt: ago(20, 0, 4), proofUrl: "/images/proof-placeholder.svg" });
  seedTopup({ id: "top_seed_siti_1", userId: "usr_siti", amount: 150_000, status: "disetujui", createdAt: ago(15), reviewedAt: ago(15, 0, 3), proofUrl: "/images/proof-placeholder.svg" });
  seedTopup({ id: "top_seed_kopi_1", userId: "usr_mitra_kopi", amount: 150_000, status: "disetujui", createdAt: ago(12), reviewedAt: ago(12, 0, 5), proofUrl: "/images/proof-placeholder.svg" });
  seedTopup({ id: "top_seed_sari_1", userId: "usr_mitra_sari", amount: 100_000, status: "disetujui", createdAt: ago(10), reviewedAt: ago(10, 0, 2), proofUrl: "/images/proof-placeholder.svg" });
  seedTopup({ id: "top_seed_budi_2", userId: "usr_budi", amount: 50_000, status: "disetujui", createdAt: ago(7), reviewedAt: ago(7, 0, 6), proofUrl: "/images/proof-placeholder.svg" });
  seedTopup({ id: "top_seed_budi_3", userId: "usr_budi", amount: 20_000, status: "kedaluwarsa", createdAt: ago(1, 5), proofUrl: null });
  seedTopup({ id: "top_seed_rina_1", userId: "usr_mitra_sayur", amount: 100_000, status: "menunggu_verifikasi", createdAt: ago(0, 0, 12), proofUrl: "/images/proof-placeholder.svg" });

  // --------------------------------------------------------------- memberships
  const buyMembership = (userId: string, plan: "plus" | "go", price: number, createdAt: string, endsAt: string) => {
    const def = BUSINESS.plans[plan];
    insertRow(db, "memberships", {
      id: newId("mem"),
      userId,
      plan,
      price,
      durationDays: def.durationDays,
      startsAt: createdAt,
      endsAt,
      status: "aktif",
      createdAt,
    });
    addWallet(userId, "langganan", -price, "membership", plan, `Langganan ${def.name}`, createdAt);
  };
  buyMembership("usr_mitra_kopi", "go", BUSINESS.plans.go.price, ago(11), ago(11, -30 * 24));
  buyMembership("usr_mitra_sari", "plus", BUSINESS.plans.plus.price, ago(2), ago(2, -7 * 24));
  // Selaraskan masa aktif dengan banner yang sedang tayang.
  db.prepare("UPDATE users SET plusExpiresAt = ? WHERE id = ?").run(later(5), "usr_mitra_sari");
  db.prepare("UPDATE users SET goExpiresAt = ? WHERE id = ?").run(later(20), "usr_mitra_kopi");

  // ----------------------------------------------------------------- products
  type SeedProduct = {
    id: string;
    mitraId: string;
    category: string;
    name: string;
    description: string;
    price: number;
    stock: number;
    image: string;
    highlighted?: boolean;
    promoUntil?: string;
  };
  const products: SeedProduct[] = [
    { id: "prd_nasi_goreng", mitraId: "usr_mitra_sari", category: "makanan-berat", name: "Nasi Goreng Kampung", description: "Nasi goreng bumbu kampung dengan telur mata sapi, acar, dan kerupuk.", price: 15000, stock: 40, image: "/images/products/nasi-goreng.jpg", highlighted: true, promoUntil: later(5) },
    { id: "prd_nasi_ayam", mitraId: "usr_mitra_sari", category: "makanan-berat", name: "Nasi Ayam Kremes", description: "Ayam ungkep gurih berbalut kremes renyah, disajikan dengan sambal terasi.", price: 18000, stock: 30, image: "/images/products/nasi-ayam.jpg" },
    { id: "prd_mie_goreng", mitraId: "usr_mitra_sari", category: "makanan-berat", name: "Mie Goreng Jawa", description: "Mie goreng dengan bumbu bawang, kol, dan suwiran ayam kampung.", price: 14000, stock: 25, image: "/images/products/mie-goreng.jpg" },
    { id: "prd_sate_ayam", mitraId: "usr_mitra_sari", category: "makanan-berat", name: "Sate Ayam 10 Tusuk", description: "Sate ayam bakar arang dengan bumbu kacang dan lontong.", price: 22000, stock: 20, image: "/images/products/sate-ayam.jpg" },
    { id: "prd_bakso", mitraId: "usr_mitra_sari", category: "makanan-berat", name: "Bakso Sapi Kuah", description: "Bakso sapi kenyal dengan kuah kaldu bening, mie, dan sawi.", price: 16000, stock: 35, image: "/images/products/bakso.jpg" },
    { id: "prd_es_teh", mitraId: "usr_mitra_sari", category: "minuman", name: "Es Teh Manis", description: "Teh melati seduh segar dengan gula batu dan es.", price: 5000, stock: 100, image: "/images/products/es-teh.jpg" },
    { id: "prd_es_jeruk", mitraId: "usr_mitra_sari", category: "minuman", name: "Es Jeruk Peras", description: "Perasan jeruk pontianak asli tanpa pemanis buatan.", price: 8000, stock: 60, image: "/images/products/jus-jeruk.jpg" },
    { id: "prd_gorengan", mitraId: "usr_mitra_sari", category: "snack-jajanan", name: "Gorengan Tempe & Bakwan", description: "Isi 5: tempe goreng, bakwan sayur, dan tahu isi hangat.", price: 10000, stock: 50, image: "/images/products/gorengan.jpg" },
    { id: "prd_kopi_susu", mitraId: "usr_mitra_kopi", category: "minuman", name: "Kopi Susu Gula Aren", description: "Espresso biji Merapi dengan susu segar dan gula aren asli.", price: 18000, stock: 40, image: "/images/products/kopi.jpg", highlighted: true, promoUntil: later(20) },
    { id: "prd_roti_bakar", mitraId: "usr_mitra_kopi", category: "kue-roti", name: "Roti Bakar Cokelat Keju", description: "Roti tawar tebal dibakar, topping cokelat lumer dan keju parut.", price: 17000, stock: 25, image: "/images/products/roti.jpg" },
    { id: "prd_donat", mitraId: "usr_mitra_kopi", category: "kue-roti", name: "Donat Gula Halus isi 4", description: "Donat empuk digoreng setiap pagi, ditaburi gula halus.", price: 12000, stock: 20, image: "/images/products/donat.jpg" },
    { id: "prd_martabak", mitraId: "usr_mitra_kopi", category: "kue-roti", name: "Martabak Manis Mini", description: "Martabak manis tipis dengan topping keju, cokelat, dan kacang.", price: 20000, stock: 15, image: "/images/products/martabak.jpg" },
    { id: "prd_kopi_hitam", mitraId: "usr_mitra_kopi", category: "minuman", name: "Kopi Hitam Tubruk", description: "Kopi robusta lokal diseduh tubruk, pahit yang jujur.", price: 10000, stock: 50, image: "/images/products/kopi.jpg" },
    { id: "prd_burger", mitraId: "usr_mitra_kopi", category: "makanan-berat", name: "Burger Ayam Crispy", description: "Roti brioche, ayam crispy, selada, dan saus rumahan.", price: 23000, stock: 18, image: "/images/products/burger.jpg" },
    { id: "prd_jus_jeruk", mitraId: "usr_mitra_kopi", category: "minuman", name: "Jus Jeruk Segar", description: "Jeruk peras dingin tanpa gula tambahan.", price: 13000, stock: 30, image: "/images/products/infused.jpg" },
    { id: "prd_paket_sayur", mitraId: "usr_mitra_sayur", category: "sayur-bahan-segar", name: "Paket Sayur Asem Segar", description: "Paket lengkap sayur asem: kacang panjang, labu siam, jagung muda, dan asam jawa.", price: 12000, stock: 20, image: "/images/products/sayur-pasar.jpg" },
    { id: "prd_bayam", mitraId: "usr_mitra_sayur", category: "sayur-bahan-segar", name: "Bayam Segar 1 Ikat", description: "Bayam hijau dipetik pagi hari dari petani lereng Merapi.", price: 4000, stock: 30, image: "/images/products/brokoli.jpg" },
    { id: "prd_brokoli", mitraId: "usr_mitra_sayur", category: "sayur-bahan-segar", name: "Brokoli Segar 500 gram", description: "Brokoli padat dan bersih, cocok untuk tumisan atau sup.", price: 15000, stock: 15, image: "/images/products/brokoli.jpg" },
    { id: "prd_kentang", mitraId: "usr_mitra_sayur", category: "sayur-bahan-segar", name: "Kentang Dieng 1 kg", description: "Kentang kuning Dieng yang pulen untuk perkedel dan sup.", price: 18000, stock: 20, image: "/images/products/kentang.jpg" },
    { id: "prd_pisang", mitraId: "usr_mitra_sayur", category: "sayur-bahan-segar", name: "Pisang Kepok 1 Sisir", description: "Pisang kepok matang pohon, manis dan legit untuk digoreng.", price: 20000, stock: 10, image: "/images/products/pisang.jpg" },
    { id: "prd_salad", mitraId: "usr_mitra_sayur", category: "sayur-bahan-segar", name: "Salad Buah Segar", description: "Potongan buah segar dengan saus yogurt madu, siap santap.", price: 15000, stock: 12, image: "/images/products/salad.jpg" },
  ];
  products.forEach((p) => {
    insertRow(db, "products", {
      id: p.id,
      mitraId: p.mitraId,
      categoryId: categoryIds.get(p.category)!,
      name: p.name,
      description: p.description,
      price: p.price,
      stock: p.stock,
      status: p.stock > 0 ? "Tersedia" : "Habis",
      imageUrl: p.image,
      isHighlighted: p.highlighted ? 1 : 0,
      promotionExpiresAt: p.promoUntil ?? null,
      removedAt: null,
      createdAt: ago(18),
      updatedAt: nowIso,
    });
  });

  // ------------------------------------------------------------------- banners
  const banners: Row[] = [
    { id: "bnr_seed_1", title: "Belanja dari Warung Tetangga", subtitle: "Masakan rumahan dan produk segar dari mitra terverifikasi di sekitarmu.", imageUrl: "/images/products/nasi-goreng.jpg", linkUrl: "/explore", slot: 1, isActive: 1, startsAt: ago(3), endsAt: later(30), createdAt: ago(3), updatedAt: nowIso },
    { id: "bnr_seed_2", title: "Punya Usaha? Punya Teras di Sini.", subtitle: "Buka halaman toko, atur menu, dan jangkau lebih banyak pelanggan.", imageUrl: "/images/stores/warung-bu-sari.jpg", linkUrl: "/register?role=mitra", slot: 2, isActive: 1, startsAt: ago(3), endsAt: later(30), createdAt: ago(3), updatedAt: nowIso },
    { id: "bnr_seed_3", title: "Ide Masak dari Bahan Segar", subtitle: "Tanya TerasAI untuk ide olahan dari sayur pilihan mitra.", imageUrl: "/images/products/sayur-pasar.jpg", linkUrl: "/explore?category=sayur-bahan-segar", slot: 3, isActive: 1, startsAt: ago(3), endsAt: later(30), createdAt: ago(3), updatedAt: nowIso },
  ];
  banners.forEach((b) => insertRow(db, "banners", b));

  // -------------------------------------------------------------- seed orders
  const productById = new Map(products.map((p) => [p.id, p]));

  type SeedOrderInput = {
    id: string;
    userId: string;
    mitraId: string;
    status: string;
    paymentMethod: "saldo" | "transfer";
    createdAt: string;
    items: { productId: string; qty: number }[];
    redeemBlocks?: number;
    proofUrl?: string | null;
    completedAt?: string;
    verifiedAt?: string;
  };

  const seedOrder = (input: SeedOrderInput, seq: number) => {
    const buyer = db.prepare("SELECT * FROM users WHERE id = ?").get(input.userId) as Record<string, SqlValue>;
    const mitra = db.prepare("SELECT * FROM users WHERE id = ?").get(input.mitraId) as Record<string, SqlValue>;
    const created = new Date(input.createdAt);
    const y = String(created.getUTCFullYear()).slice(-2);
    const m = String(created.getUTCMonth() + 1).padStart(2, "0");
    const day = String(created.getUTCDate()).padStart(2, "0");
    const orderNumber = `TU-${y}${m}${day}-S${String(seq).padStart(3, "0")}`;

    const lines = input.items.map((it) => {
      const p = productById.get(it.productId);
      if (!p) throw new Error(`Produk seed tidak ditemukan: ${it.productId}`);
      return { productId: p.id, name: p.name, price: p.price, qty: it.qty };
    });
    const subtotal = lines.reduce((sum, l) => sum + l.price * l.qty, 0);
    const blocks = input.redeemBlocks ?? 0;
    const discount = blocks * BUSINESS.points.redeemBlockValue;
    const pointsUsed = blocks * BUSINESS.points.redeemBlockPoints;
    const totalPrice = subtotal - discount;
    const portions = lines.reduce((sum, l) => sum + l.qty, 0);
    const isCompleted = input.status === "selesai";
    const isSaldo = input.paymentMethod === "saldo";
    const verified = isSaldo || Boolean(input.verifiedAt);
    const completedAt = isCompleted ? (input.completedAt ?? new Date(created.getTime() + 2 * 3600_000).toISOString()) : null;
    const adminFeePerPortion = mitra.isGo
      ? BUSINESS.plans.go.adminFeePerPortion
      : mitra.isPlus
        ? BUSINESS.plans.plus.adminFeePerPortion
        : BUSINESS.reguler.adminFeePerPortion;

    insertRow(db, "orders", {
      id: input.id,
      orderNumber,
      userId: input.userId,
      mitraId: input.mitraId,
      storeName: String(mitra.storeName ?? "Toko Mitra"),
      userName: String(buyer.name),
      userPhone: String(buyer.phone ?? ""),
      deliveryType: "Diantarkan",
      deliveryAddress: String(buyer.address ?? ""),
      subtotal,
      discount,
      pointsUsed,
      totalPrice,
      status: input.status,
      paymentMethod: input.paymentMethod,
      paymentProofUrl: isSaldo ? "[Dibayar via TerasPay]" : (input.proofUrl ?? null),
      paymentVerified: verified ? 1 : 0,
      paymentVerifiedAt: isSaldo ? input.createdAt : (input.verifiedAt ?? null),
      pointsAwarded: isCompleted ? 1 : 0,
      adminFeeTotal: isCompleted ? adminFeePerPortion * portions : 0,
      note: null,
      createdAt: input.createdAt,
      updatedAt: completedAt ?? input.createdAt,
      expiresAt: new Date(created.getTime() + BUSINESS.orderExpiryMinutes * 60_000).toISOString(),
      paidAt: isSaldo ? input.createdAt : (input.verifiedAt ?? null),
      completedAt,
      cancelledAt: null,
    });

    lines.forEach((l) =>
      insertRow(db, "order_items", {
        id: newId("oit"),
        orderId: input.id,
        productId: l.productId,
        name: l.name,
        price: l.price,
        qty: l.qty,
      }),
    );

    const ev = (actorId: string | null, actorName: string, actorRole: string, action: string, from: string | null, to: string | null, note: string | null, at: string) => {
      insertRow(db, "order_events", {
        id: newId("oev"),
        orderId: input.id,
        actorId,
        actorName,
        actorRole,
        action,
        fromStatus: from,
        toStatus: to,
        note,
        createdAt: at,
      });
    };

    ev(String(buyer.id), String(buyer.name), "customer", "order_dibuat", null, "menunggu_pembayaran", `Pesanan ${orderNumber} dibuat`, input.createdAt);

    if (isSaldo) {
      addWallet(input.userId, "pembayaran", -totalPrice, "order", input.id, `Pembayaran pesanan ${orderNumber}`, input.createdAt);
      ev(null, "Sistem", "system", "pembayaran_saldo", "menunggu_pembayaran", "diproses", "Dibayar instan dengan TerasPay", input.createdAt);
    } else if (verified) {
      ev(String(mitra.id), String(mitra.name), "mitra", "pembayaran_diverifikasi", "menunggu_verifikasi", "diproses", "Bukti transfer sesuai", String(input.verifiedAt));
    } else if (input.proofUrl) {
      ev(String(buyer.id), String(buyer.name), "customer", "bukti_diunggah", "menunggu_pembayaran", "menunggu_verifikasi", "Bukti transfer diunggah", input.createdAt);
    }

    if (pointsUsed > 0) {
      addPoints(input.userId, "redeem_diskon", -pointsUsed, "order", input.id, `Tukar ${pointsUsed} poin untuk diskon ${BUSINESS.points.redeemBlockValue}`, input.createdAt);
    }

    if (input.status === "siap" || isCompleted) {
      ev(String(mitra.id), String(mitra.name), "mitra", "status_diubah", "diproses", "siap", "Pesanan siap diambil / dikirim", new Date(created.getTime() + 30 * 60_000).toISOString());
    }
    if (isCompleted && completedAt) {
      ev(String(mitra.id), String(mitra.name), "mitra", "status_diubah", "siap", "selesai", "Pesanan selesai", completedAt);
      addPoints(input.userId, "belanja", portions * BUSINESS.points.customerPerPortion, "order", input.id, `Poin belanja ${portions} porsi`, completedAt);
      addPoints(input.mitraId, "penjualan", portions * BUSINESS.points.mitraPerPortion, "order", input.id, `Poin penjualan ${portions} porsi`, completedAt);
      return;
    }
  };

  // Urutan kronologis (poin & saldo per pengguna dihitung berurutan).
  seedOrder({ id: "ord_seed_01", userId: "usr_budi", mitraId: "usr_mitra_sari", status: "selesai", paymentMethod: "saldo", createdAt: ago(12), items: [{ productId: "prd_nasi_goreng", qty: 2 }, { productId: "prd_es_teh", qty: 1 }] }, 101);
  seedOrder({ id: "ord_seed_02", userId: "usr_budi", mitraId: "usr_mitra_kopi", status: "selesai", paymentMethod: "transfer", createdAt: ago(9), verifiedAt: ago(9, 0, -10), items: [{ productId: "prd_kopi_susu", qty: 1 }, { productId: "prd_roti_bakar", qty: 1 }], proofUrl: "/images/proof-placeholder.svg" }, 102);
  seedOrder({ id: "ord_seed_03", userId: "usr_siti", mitraId: "usr_mitra_sari", status: "selesai", paymentMethod: "saldo", createdAt: ago(6), items: [{ productId: "prd_nasi_ayam", qty: 1 }, { productId: "prd_bakso", qty: 1 }, { productId: "prd_es_teh", qty: 2 }] }, 103);
  seedOrder({ id: "ord_seed_04", userId: "usr_budi", mitraId: "usr_mitra_sayur", status: "selesai", paymentMethod: "saldo", createdAt: ago(5), items: [{ productId: "prd_paket_sayur", qty: 1 }, { productId: "prd_brokoli", qty: 1 }, { productId: "prd_kentang", qty: 1 }] }, 104);
  seedOrder({ id: "ord_seed_05", userId: "usr_budi", mitraId: "usr_mitra_kopi", status: "selesai", paymentMethod: "saldo", createdAt: ago(3), items: [{ productId: "prd_kopi_susu", qty: 2 }, { productId: "prd_donat", qty: 1 }] }, 105);
  seedOrder({ id: "ord_seed_06", userId: "usr_budi", mitraId: "usr_mitra_sari", status: "selesai", paymentMethod: "saldo", createdAt: ago(2), items: [{ productId: "prd_nasi_goreng", qty: 2 }, { productId: "prd_sate_ayam", qty: 1 }, { productId: "prd_es_jeruk", qty: 1 }], redeemBlocks: 1 }, 106);
  seedOrder({ id: "ord_seed_07", userId: "usr_siti", mitraId: "usr_mitra_kopi", status: "selesai", paymentMethod: "saldo", createdAt: ago(1), items: [{ productId: "prd_martabak", qty: 1 }, { productId: "prd_kopi_susu", qty: 1 }] }, 107);
  seedOrder({ id: "ord_seed_08", userId: "usr_budi", mitraId: "usr_mitra_sari", status: "siap", paymentMethod: "saldo", createdAt: ago(0, 3), items: [{ productId: "prd_mie_goreng", qty: 1 }, { productId: "prd_es_teh", qty: 1 }] }, 108);
  seedOrder({ id: "ord_seed_09", userId: "usr_siti", mitraId: "usr_mitra_sari", status: "menunggu_verifikasi", paymentMethod: "transfer", createdAt: ago(0, 0, 10), proofUrl: "/images/proof-placeholder.svg", items: [{ productId: "prd_nasi_goreng", qty: 1 }] }, 109);
  seedOrder({ id: "ord_seed_10", userId: "usr_siti", mitraId: "usr_mitra_sayur", status: "menunggu_pembayaran", paymentMethod: "transfer", createdAt: ago(0, 0, 8), items: [{ productId: "prd_bayam", qty: 2 }, { productId: "prd_pisang", qty: 1 }] }, 110);

  // ----------------------------------------------------------------- audit log
  insertRow(db, "audit_logs", {
    id: newId("aud"),
    actorId: "usr_admin",
    actorName: "Admin TerasUsaha",
    action: "seed_demo",
    targetType: "system",
    targetId: null,
    detail: "Data demo TerasUsaha dibuat",
    createdAt: nowIso,
  });
}

export const DEMO_ACCOUNTS = [
  { role: "Pelanggan", email: "pembeli@terasusaha.id", password: "Pembeli#2026", name: "Budi Santoso" },
  { role: "Mitra (TerasPlus)", email: "mitra@terasusaha.id", password: "Mitra#2026", name: "Warung Bu Sari" },
  { role: "Mitra (TerasGo)", email: "mitra2@terasusaha.id", password: "Mitra#2026", name: "Kopi & Roti Teras" },
  { role: "Mitra (Reguler)", email: "mitra3@terasusaha.id", password: "Mitra#2026", name: "Dapur Sayur Segar" },
  { role: "Admin", email: "admin@terasusaha.id", password: "terasusaha", name: "Admin TerasUsaha" },
] as const;
