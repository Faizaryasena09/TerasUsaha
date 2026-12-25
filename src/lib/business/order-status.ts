import type { OrderStatus } from "@/constants/status";

export type TransitionActor = "customer" | "mitra" | "admin";

/**
 * Matriks transisi status pesanan per peran.
 * - Pelanggan hanya dapat membatalkan pesanan yang belum terverifikasi, dan
 *   mengunggah bukti (menunggu_pembayaran → menunggu_verifikasi, ditangani aksi terpisah).
 * - Mitra hanya untuk pesanan miliknya sendiri (dicek di service).
 * - Admin dapat melakukan semua langkah mitra + pembatalan pesanan berbayar (dengan refund).
 */
const TRANSITIONS: Record<TransitionActor, Partial<Record<OrderStatus, OrderStatus[]>>> = {
  customer: {
    menunggu_pembayaran: ["dibatalkan", "menunggu_verifikasi"],
    menunggu_verifikasi: ["dibatalkan"],
  },
  mitra: {
    menunggu_verifikasi: ["diproses", "ditolak"],
    diproses: ["siap", "ditolak"],
    siap: ["selesai"],
  },
  admin: {
    menunggu_pembayaran: ["dibatalkan"],
    menunggu_verifikasi: ["diproses", "ditolak", "dibatalkan"],
    diproses: ["siap", "ditolak", "dibatalkan"],
    siap: ["selesai", "dibatalkan"],
  },
};

export function isTerminalStatus(status: OrderStatus): boolean {
  return status === "selesai" || status === "dibatalkan" || status === "ditolak";
}

export function canTransition(from: OrderStatus, to: OrderStatus, actor: TransitionActor): boolean {
  return (TRANSITIONS[actor][from] ?? []).includes(to);
}

export function nextStatusesFor(from: OrderStatus, actor: TransitionActor): OrderStatus[] {
  return TRANSITIONS[actor][from] ?? [];
}

export const ORDER_ACTION_LABEL: Partial<Record<OrderStatus, string>> = {
  diproses: "Verifikasi & Proses",
  siap: "Siap Diambil / Dikirim",
  selesai: "Selesaikan Pesanan",
  ditolak: "Tolak Pesanan",
  dibatalkan: "Batalkan Pesanan",
  menunggu_verifikasi: "Tandai Bukti Diunggah",
};
