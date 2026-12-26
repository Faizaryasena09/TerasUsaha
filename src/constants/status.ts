/**
 * Status terstruktur untuk pesanan, top-up, dan transaksi.
 * Status lama LarisinYuk dipetakan ke kunci di bawah (lihat LEGACY_*_MAP).
 */

export const ORDER_STATUSES = [
  "menunggu_pembayaran",
  "menunggu_verifikasi",
  "diproses",
  "siap",
  "selesai",
  "dibatalkan",
  "ditolak",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  menunggu_pembayaran: "Menunggu Pembayaran",
  menunggu_verifikasi: "Menunggu Verifikasi",
  diproses: "Diproses",
  siap: "Siap Diambil / Dikirim",
  selesai: "Selesai",
  dibatalkan: "Dibatalkan",
  ditolak: "Ditolak",
};

export const ORDER_STATUS_DESCRIPTION: Record<OrderStatus, string> = {
  menunggu_pembayaran: "Selesaikan pembayaran sebelum batas waktu agar pesanan tidak otomatis dibatalkan.",
  menunggu_verifikasi: "Bukti pembayaran sudah diterima dan sedang diperiksa oleh mitra.",
  diproses: "Pembayaran terverifikasi. Pesanan sedang disiapkan oleh mitra.",
  siap: "Pesanan siap diambil atau sedang dalam pengiriman.",
  selesai: "Pesanan selesai. Poin loyalitas telah diberikan.",
  dibatalkan: "Pesanan dibatalkan. Stok dikembalikan dan pembayaran TerasPay (jika ada) dikembalikan.",
  ditolak: "Pesanan ditolak oleh mitra atau admin. Pembayaran TerasPay (jika ada) dikembalikan.",
};

/** Kelas Tailwind badge per status (dipakai di seluruh UI). */
export const ORDER_STATUS_TONE: Record<OrderStatus, string> = {
  menunggu_pembayaran: "bg-amber-50 text-amber-800 border-amber-200",
  menunggu_verifikasi: "bg-sky-50 text-sky-800 border-sky-200",
  diproses: "bg-indigo-50 text-indigo-800 border-indigo-200",
  siap: "bg-violet-50 text-violet-800 border-violet-200",
  selesai: "bg-emerald-50 text-emerald-800 border-emerald-200",
  dibatalkan: "bg-slate-100 text-slate-600 border-slate-200",
  ditolak: "bg-rose-50 text-rose-700 border-rose-200",
};

export const TOPUP_STATUSES = [
  "menunggu_pembayaran",
  "menunggu_verifikasi",
  "disetujui",
  "ditolak",
  "kedaluwarsa",
] as const;

export type TopupStatus = (typeof TOPUP_STATUSES)[number];

export const TOPUP_STATUS_LABEL: Record<TopupStatus, string> = {
  menunggu_pembayaran: "Menunggu Pembayaran",
  menunggu_verifikasi: "Menunggu Verifikasi",
  disetujui: "Disetujui",
  ditolak: "Ditolak",
  kedaluwarsa: "Kedaluwarsa",
};

export const TOPUP_STATUS_TONE: Record<TopupStatus, string> = {
  menunggu_pembayaran: "bg-rose-50 text-rose-700 border-rose-200",
  menunggu_verifikasi: "bg-sky-50 text-sky-800 border-sky-200",
  disetujui: "bg-emerald-50 text-emerald-800 border-emerald-200",
  ditolak: "bg-slate-100 text-slate-600 border-slate-200",
  kedaluwarsa: "bg-slate-100 text-slate-500 border-slate-200",
};

export const USER_ROLES = ["customer", "mitra", "admin"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const ROLE_LABEL: Record<UserRole, string> = {
  customer: "Pelanggan",
  mitra: "Mitra",
  admin: "Admin",
};

export const USER_STATUSES = ["active", "suspended", "deleted"] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const PAYMENT_METHOD_LABEL: Record<"saldo" | "transfer", string> = {
  saldo: "TerasPay",
  transfer: "Transfer / QRIS Manual",
};

/** Pemetaan status lama LarisinYuk â†’ status baru. */
export const LEGACY_ORDER_STATUS_MAP: Record<string, OrderStatus> = {
  "Menunggu Pembayaran": "menunggu_pembayaran",
  "Sedang Dikemas": "diproses",
  "Sedang Dikirim": "siap",
  Selesai: "selesai",
  "Dibatalkan Otomatis (Timeout 30 Menit)": "dibatalkan",
};

export const LEGACY_TOPUP_STATUS_MAP: Record<string, TopupStatus> = {
  "Menunggu Pembayaran": "menunggu_pembayaran",
  "Sedang Diproses / Diverifikasi Admin": "menunggu_verifikasi",
  Selesai: "disetujui",
};

/** Kategori bawaan (seed). Admin tetap dapat menambah/mengubah lewat /admin/categories. */
export const DEFAULT_CATEGORIES = [
  { name: "Makanan Berat", slug: "makanan-berat", icon: "UtensilsCrossed", description: "Nasi, mie, sate, dan hidangan kenyang lainnya." },
  { name: "Snack & Jajanan", slug: "snack-jajanan", icon: "Cookie", description: "Gorengan, kue basah, dan camilan hangat." },
  { name: "Minuman", slug: "minuman", icon: "Coffee", description: "Kopi, teh, jus, dan minuman segar." },
  { name: "Kue & Roti", slug: "kue-roti", icon: "CakeSlice", description: "Roti, donat, martabak manis, dan kue rumahan." },
  { name: "Sayur & Bahan Segar", slug: "sayur-bahan-segar", icon: "Leaf", description: "Sayur, buah, dan bahan masakan segar harian." },
] as const;

export const RECIPE_CATEGORY_SLUG = "sayur-bahan-segar";

