/**
 * Pusat konfigurasi aturan bisnis TerasUsaha.
 *
 * Semua angka di bawah diaudit dari implementasi LarisinYuk (index.html)
 * lalu dipusatkan di sini agar mudah diubah tanpa menyentuh kode transaksi.
 * Lihat README bagian "Aturan Bisnis Hasil Audit" untuk detailnya.
 */

export type PlanId = "reguler" | "plus" | "go";

export interface PlanConfig {
  id: Exclude<PlanId, "reguler">;
  name: string;
  price: number;
  /** Harga khusus upgrade dari paket Plus yang masih aktif. */
  upgradeFromPlusPrice?: number;
  durationDays: number;
  adminFeePerPortion: number;
  bannerSlots: number;
  aiDailyLimit: number;
  tagline: string;
  benefits: string[];
}

export const BUSINESS = {
  brand: {
    name: "TerasUsaha",
    tagline: "Tumbuh Bersama, Mulai dari Teras.",
    positioning: "Setiap usaha punya cerita. Setiap usaha punya tempat untuk tumbuh.",
  },
  /** Batas waktu pembayaran transfer & verifikasi (menit). */
  orderExpiryMinutes: 30,
  topupExpiryMinutes: 30,
  topupMinAmount: 10_000,
  topupMaxAmount: 10_000_000,
  maxQtyPerItem: 99,
  points: {
    customerPerPortion: 5,
    mitraPerPortion: 10,
    welcomeCustomer: 50,
    welcomeMitra: 80,
    redeemBlockPoints: 300,
    redeemBlockValue: 1000,
    bannerSlotCost: 250,
    extraPlusGoSlotCost: 200,
  },
  reguler: {
    adminFeePerPortion: 1000,
    bannerSlots: 0,
    aiDailyLimit: 2,
  },
  plans: {
    plus: {
      id: "plus",
      name: "TerasUsaha Plus",
      price: 15000,
      durationDays: 7,
      adminFeePerPortion: 500,
      bannerSlots: 1,
      aiDailyLimit: 10,
      tagline: "Untuk warung yang siap mulai dikenal.",
      benefits: [
        "Halaman toko eksklusif di direktori TerasUsaha",
        "Biaya admin Rp500 per porsi",
        "1 slot produk di banner utama",
        "Kuota AI Koki 10 kali per hari",
      ],
    },
    go: {
      id: "go",
      name: "TerasUsaha Go",
      price: 50000,
      upgradeFromPlusPrice: 35000,
      durationDays: 30,
      adminFeePerPortion: 100,
      bannerSlots: 2,
      aiDailyLimit: 20,
      tagline: "Untuk usaha yang ingin tumbuh lebih jauh.",
      benefits: [
        "Halaman toko eksklusif di direktori TerasUsaha",
        "Biaya admin termurah Rp100 per porsi",
        "2 slot produk di banner utama",
        "Kuota AI Koki 20 kali per hari",
      ],
    },
  } satisfies Record<"plus" | "go", PlanConfig>,
  /** Aturan visibilitas terpusat (dipertahankan dari model bisnis sumber). */
  visibility: {
    /** Halaman toko eksklusif & direktori hanya untuk mitra Plus/Go aktif. */
    storePageRequiresSubscription: true,
    /** Produk unggulan hanya tampil di banner jika mitra masih berlangganan. */
    bannerRequiresSubscription: true,
  },
  /** Batas ukuran file mentah sebelum kompresi klien (byte). */
  upload: {
    maxRawBytes: 8 * 1024 * 1024,
    allowedTypes: ["image/jpeg", "image/png", "image/webp"] as string[],
  },
} as const;

export const PLAN_ORDER: PlanId[] = ["reguler", "plus", "go"];

export const REGULER_LIMITS = {
  adminFeePerPortion: BUSINESS.reguler.adminFeePerPortion,
  bannerSlots: BUSINESS.reguler.bannerSlots,
  aiDailyLimit: BUSINESS.reguler.aiDailyLimit,
};

/** Aturan poin yang dipakai di keranjang, checkout, dan halaman reward. */
export const POINT_RULES = {
  perPortionBuyer: BUSINESS.points.customerPerPortion,
  perPortionMitra: BUSINESS.points.mitraPerPortion,
  redeemBlockPoints: BUSINESS.points.redeemBlockPoints,
  redeemBlockValue: BUSINESS.points.redeemBlockValue,
  bannerSlotCost: BUSINESS.points.bannerSlotCost,
  extraPlusGoSlotCost: BUSINESS.points.extraPlusGoSlotCost,
  welcomeCustomer: BUSINESS.points.welcomeCustomer,
  welcomeMitra: BUSINESS.points.welcomeMitra,
};

/** Jumlah blok redeem (300 poin = Rp1.000) yang boleh dipakai untuk subtotal tertentu. */
export function maxRedeemBlocks(points: number, subtotal: number): number {
  if (!Number.isFinite(points) || !Number.isFinite(subtotal) || subtotal <= 0) return 0;
  const byPoints = Math.floor(Math.max(0, points) / POINT_RULES.redeemBlockPoints);
  const bySubtotal = Math.floor(subtotal / POINT_RULES.redeemBlockValue);
  return Math.max(0, Math.min(byPoints, bySubtotal));
}

/** Info minimal pengguna yang dibutuhkan untuk menghitung paket & limit. */
export interface PlanHolder {
  isPlus?: number | boolean | null;
  plusExpiresAt?: string | null;
  isGo?: number | boolean | null;
  goExpiresAt?: string | null;
  bonusBannerSlots?: number | null;
  bonusPlusGoSlots?: number | null;
}

export interface PlanLimits {
  plan: PlanId;
  adminFeePerPortion: number;
  baseBannerSlots: number;
  bonusBannerSlots: number;
  bonusPlusGoSlots: number;
  /** Total slot banner yang boleh dipakai (hanya berlaku untuk Plus/Go). */
  bannerSlots: number;
  aiDailyLimit: number;
  canHighlight: boolean;
  canHaveStorePage: boolean;
}

/** Paket aktif dihitung dari flag + tanggal kedaluwarsa (sumber kebenaran: server). */
export function getEffectivePlan(user: PlanHolder, now: Date = new Date()): PlanId {
  const t = now.getTime();
  const goActive = Boolean(user.isGo) && (!user.goExpiresAt || new Date(user.goExpiresAt).getTime() > t);
  const plusActive = Boolean(user.isPlus) && (!user.plusExpiresAt || new Date(user.plusExpiresAt).getTime() > t);
  if (goActive) return "go";
  if (plusActive) return "plus";
  return "reguler";
}

export function getPlanLimits(user: PlanHolder, now: Date = new Date()): PlanLimits {
  const plan = getEffectivePlan(user, now);
  const def: PlanConfig | null = plan === "reguler" ? null : BUSINESS.plans[plan];
  const bonusBannerSlots = Math.max(0, Math.floor(Number(user.bonusBannerSlots ?? 0)));
  const bonusPlusGoSlots = Math.max(0, Math.floor(Number(user.bonusPlusGoSlots ?? 0)));
  return {
    plan,
    adminFeePerPortion: def?.adminFeePerPortion ?? BUSINESS.reguler.adminFeePerPortion,
    baseBannerSlots: def?.bannerSlots ?? 0,
    bonusBannerSlots,
    bonusPlusGoSlots,
    bannerSlots: def ? def.bannerSlots + bonusBannerSlots + bonusPlusGoSlots : 0,
    aiDailyLimit: def?.aiDailyLimit ?? BUSINESS.reguler.aiDailyLimit,
    canHighlight: def !== null,
    canHaveStorePage: def !== null,
  };
}

/**
 * Harga langganan.
 * - Plus: Rp15.000 / 7 hari.
 * - Go: Rp50.000 / 30 hari, atau Rp35.000 bila mitra sedang aktif Plus (upgrade).
 * (Nilai Plus Rp35.000 / Go Rp50.000 pada brief berasal dari harga upgrade & harga dasar Go —
 *  angka aktual sumber adalah Plus Rp15.000 dan Go Rp50.000/Rp35.000; lihat README.)
 */
export function getMembershipPrice(
  plan: "plus" | "go",
  holder: PlanHolder,
  now: Date = new Date(),
): number {
  const def = BUSINESS.plans[plan] as PlanConfig;
  if (plan === "go" && getEffectivePlan(holder, now) === "plus" && def.upgradeFromPlusPrice) {
    return def.upgradeFromPlusPrice;
  }
  return def.price;
}

/**
 * Menghitung periode langganan baru.
 * - Perpanjangan paket yang sama: masa aktif ditambahkan dari tanggal kedaluwarsa berjalan.
 * - Upgrade Plus → Go (atau ganti paket): dihitung mulai sekarang.
 */
export function getMembershipPeriod(
  plan: "plus" | "go",
  holder: PlanHolder,
  now: Date = new Date(),
): { startsAt: string; endsAt: string } {
  const def = BUSINESS.plans[plan];
  const activePlan = getEffectivePlan(holder, now);
  let startMs = now.getTime();
  if (activePlan === plan) {
    const expiry = plan === "go" ? holder.goExpiresAt : holder.plusExpiresAt;
    if (expiry && new Date(expiry).getTime() > startMs) startMs = new Date(expiry).getTime();
  }
  return {
    startsAt: new Date(startMs).toISOString(),
    endsAt: new Date(startMs + def.durationDays * 86_400_000).toISOString(),
  };
}
