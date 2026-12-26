import type {
  OrderStatus,
  TopupStatus,
  UserRole,
  UserStatus,
} from "@/constants/status";

export type PaymentMethod = "saldo" | "transfer";

export interface User {
  id: string;
  email: string;
  passwordHash: string | null;
  googleId: string | null;
  name: string;
  phone: string;
  address: string;
  role: UserRole;
  status: UserStatus;
  avatarUrl: string | null;
  storeName: string | null;
  storeSlug: string | null;
  storeSlugUpdatedAt: string | null;
  storeDesc: string | null;
  storePhoto: string | null;
  storeCover: string | null;
  locationText: string | null;
  lat: number | null;
  lon: number | null;
  isClosed: number;
  openTime: string;
  closeTime: string;
  danaNumber: string | null;
  gopayNumber: string | null;
  bankAccount: string | null;
  qrisUrl: string | null;
  balance: number;
  points: number;
  isPlus: number;
  plusExpiresAt: string | null;
  isGo: number;
  goExpiresAt: string | null;
  bonusBannerSlots: number;
  bonusPlusGoSlots: number;
  aiUsageDate: string | null;
  aiUsageCount: number;
  memberCode: string | null;
  inviteCode: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export type SafeUser = Omit<User, "passwordHash">;

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  icon: string;
  sortOrder: number;
  isActive: number;
  createdAt: string;
}

export type ProductStatus = "Tersedia" | "Habis" | "Nonaktif";

export interface Product {
  id: string;
  mitraId: string;
  categoryId: string;
  name: string;
  description: string;
  keywords: string;
  price: number;
  stock: number;
  status: ProductStatus;
  imageUrl: string;
  isHighlighted: number;
  promotionExpiresAt: string | null;
  removedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Produk + data toko & kategori untuk tampilan katalog. */
export interface ProductView extends Product {
  categoryName: string;
  categorySlug: string;
  categoryIcon: string;
  storeName: string;
  storeSlug: string;
  storeDesc: string;
  storeIsClosed: number;
  storeIsPlus: number;
  storeIsGo: number;
  storeLat: number | null;
  storeLon: number | null;
  storeLocation: string;
  storePhoto: string | null;
  /** Efektif: sedang dipromosikan di banner utama (sudah dicek paket & masa berlaku). */
  highlighted: boolean;
  /** Apakah toko memiliki halaman eksklusif aktif (TerasPlus/TerasGo) sesuai aturan visibilitas. */
  storeHasPage: boolean;
  soldCount: number;
  distanceKm: number | null;
}

/** Toko mitra untuk direktori & halaman toko. */
export interface StoreView {
  id: string;
  slug: string;
  name: string;
  ownerName: string;
  description: string;
  photo: string | null;
  cover: string | null;
  address: string;
  lat: number | null;
  lon: number | null;
  isClosed: boolean;
  openTime: string;
  closeTime: string;
  phone: string;
  plan: "plus" | "go" | "reguler";
  isPlus: boolean;
  isGo: boolean;
  plusExpiresAt: string | null;
  goExpiresAt: string | null;
  productCount: number;
  distanceKm: number | null;
  createdAt: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  mitraId: string;
  storeName: string;
  userName: string;
  userPhone: string;
  deliveryType: string;
  deliveryAddress: string;
  subtotal: number;
  discount: number;
  pointsUsed: number;
  totalPrice: number;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentProofUrl: string | null;
  paymentVerified: number;
  paymentVerifiedAt: string | null;
  pointsAwarded: number;
  adminFeeTotal: number;
  note: string | null;
  createdAt: string;
  updatedAt: string;
  expiresAt: string | null;
  paidAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
}

export interface OrderItem {
  id: string;
  orderId: string;
  productId: string;
  name: string;
  price: number;
  qty: number;
}

export interface OrderEvent {
  id: string;
  orderId: string;
  actorId: string | null;
  actorName: string;
  actorRole: string;
  action: string;
  fromStatus: string | null;
  toStatus: string | null;
  note: string | null;
  createdAt: string;
}

export interface OrderWithItems extends Order {
  items: OrderItem[];
  events?: OrderEvent[];
  buyerEmail?: string;
  mitraPhone?: string | null;
  mitraStorePhone?: string | null;
}

export interface Topup {
  id: string;
  userId: string;
  amount: number;
  proofUrl: string | null;
  status: TopupStatus;
  note: string | null;
  adminNote: string | null;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
  reviewedBy: string | null;
  reviewedAt: string | null;
}

export interface TopupWithUser extends Topup {
  userName: string;
  userEmail: string;
  userPhone: string;
  storeName: string | null;
}

export type WalletTxType =
  | "topup"
  | "pembayaran"
  | "refund"
  | "penyesuaian_admin"
  | "langganan"
  | "pembatalan_topup";

export interface WalletTransaction {
  id: string;
  userId: string;
  type: WalletTxType;
  amount: number;
  balanceAfter: number;
  referenceType: string | null;
  referenceId: string | null;
  note: string | null;
  createdAt: string;
}

export interface WalletTransactionWithUser extends WalletTransaction {
  userName: string;
  userEmail: string;
}

export type PointTxType =
  | "registrasi"
  | "belanja"
  | "penjualan"
  | "redeem_diskon"
  | "redeem_slot"
  | "refund"
  | "penyesuaian_admin";

export interface PointTransaction {
  id: string;
  userId: string;
  type: PointTxType;
  amount: number;
  balanceAfter: number;
  referenceType: string | null;
  referenceId: string | null;
  note: string | null;
  createdAt: string;
}

export interface Membership {
  id: string;
  userId: string;
  plan: "plus" | "go";
  price: number;
  durationDays: number;
  startsAt: string;
  endsAt: string;
  status: "aktif" | "kedaluwarsa" | "dibatalkan";
  createdAt: string;
}

export interface MembershipWithUser extends Membership {
  userName: string;
  userEmail: string;
  storeName: string | null;
}

export interface Banner {
  id: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  linkUrl: string;
  slot: number;
  isActive: number;
  startsAt: string | null;
  endsAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PasswordResetRequest {
  id: string;
  userId: string;
  email: string;
  status: "menunggu" | "selesai";
  createdAt: string;
  resolvedAt: string | null;
  resolvedBy: string | null;
  userName?: string;
}

export interface AuditLog {
  id: string;
  actorId: string | null;
  actorName: string;
  action: string;
  targetType: string | null;
  targetId: string | null;
  detail: string | null;
  createdAt: string;
}

/** Item keranjang yang disimpan di server (tabel cart_items) atau klien. */
export interface CartLine {
  productId: string;
  qty: number;
}

export interface ActionResult<T = undefined> {
  ok: boolean;
  message?: string;
  error?: string;
  code?: string;
  data?: T;
}
