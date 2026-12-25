import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/lib/db/connection";
import { checkout } from "@/services/checkout.service";
import { transitionOrder } from "@/services/order.service";
import { adminRemoveHighlight, redeemSlot, toggleProductHighlight } from "@/services/membership.service";
import { getMaintenanceInfo, runMaintenance } from "@/services/maintenance.service";
import { getEffectivePlan, getPlanLimits } from "@/config/business";
import {
  ADMIN_ACTOR,
  ADMIN_ORDER_ACTOR,
  BUDI_ACTOR,
  KOPI_ACTOR,
  SARI_ACTOR,
  SITI_ACTOR,
  closeTestDb,
  countRows,
  expectAppError,
  freshSeededDb,
  getOrder,
  getProduct,
  getUser,
} from "./helpers";

beforeEach(() => {
  freshSeededDb();
});

afterAll(() => {
  closeTestDb();
});

const DAY = 86_400_000;
const HOUR = 3_600_000;

describe("penyelesaian pesanan & poin", () => {
  it("menyelesaikan pesanan memberi poin pembeli & mitra tepat satu kali serta mencatat biaya admin", () => {
    // ord_seed_08: Budi, Warung Bu Sari (Plus), saldo, siap, 2 porsi (mie goreng + es teh).
    const budiBefore = getUser("usr_budi").points;
    const sariBefore = getUser("usr_mitra_sari").points;

    // Pelanggan tidak berwenang menyelesaikan pesanan; mitra lain juga tidak.
    expectAppError(() => transitionOrder(BUDI_ACTOR, "ord_seed_08", "selesai"), "INVALID_TRANSITION");
    expectAppError(() => transitionOrder(KOPI_ACTOR, "ord_seed_08", "selesai"), "FORBIDDEN");
    // Status tidak dikenal / lompatan status ditolak.
    expectAppError(() => transitionOrder(SARI_ACTOR, "ord_seed_08", "entah"), "INVALID_STATUS");
    expectAppError(() => transitionOrder(SARI_ACTOR, "ord_seed_08", "diproses"), "INVALID_TRANSITION");
    expectAppError(() => transitionOrder(SARI_ACTOR, "ord_tidak_ada", "selesai"), "ORDER_NOT_FOUND");

    const result = transitionOrder(SARI_ACTOR, "ord_seed_08", "selesai");
    expect(result.ok).toBe(true);

    const order = getOrder("ord_seed_08");
    expect(order.status).toBe("selesai");
    expect(order.pointsAwarded).toBe(1);
    expect(order.adminFeeTotal).toBe(1000); // 2 porsi × Rp500 (Plus)
    expect(order.completedAt).not.toBeNull();
    expect(order.paymentVerified).toBe(1);
    expect(getUser("usr_budi").points).toBe(budiBefore + 10); // 2 porsi × 5 poin
    expect(getUser("usr_mitra_sari").points).toBe(sariBefore + 20); // 2 porsi × 10 poin

    // Event & ledger poin tercatat.
    const buyerTx = getDb()
      .prepare("SELECT amount, type FROM point_transactions WHERE userId = ? AND referenceId = ? AND type = 'belanja'")
      .all("usr_budi", "ord_seed_08") as unknown as { amount: number; type: string }[];
    expect(buyerTx).toHaveLength(1);
    expect(buyerTx[0].amount).toBe(10);
    const mitraTx = getDb()
      .prepare("SELECT amount FROM point_transactions WHERE userId = ? AND referenceId = ? AND type = 'penjualan'")
      .all("usr_mitra_sari", "ord_seed_08") as unknown as { amount: number }[];
    expect(mitraTx).toHaveLength(1);
    expect(mitraTx[0].amount).toBe(20);
    const lastEvent = getDb()
      .prepare("SELECT actorRole, action, fromStatus, toStatus FROM order_events WHERE orderId = ? ORDER BY rowid DESC LIMIT 1")
      .get("ord_seed_08") as unknown as { actorRole: string; action: string; fromStatus: string; toStatus: string };
    expect(lastEvent).toEqual({ actorRole: "mitra", action: "pesanan_selesai", fromStatus: "siap", toStatus: "selesai" });

    // Percobaan kedua (mitra maupun admin) ditolak dan poin tidak bertambah lagi.
    expectAppError(() => transitionOrder(SARI_ACTOR, "ord_seed_08", "selesai"), "ORDER_FINAL");
    expectAppError(() => transitionOrder(ADMIN_ORDER_ACTOR, "ord_seed_08", "selesai"), "ORDER_FINAL");
    expect(getUser("usr_budi").points).toBe(budiBefore + 10);
    expect(getUser("usr_mitra_sari").points).toBe(sariBefore + 20);
    expect(
      countRows("SELECT COUNT(*) AS c FROM point_transactions WHERE referenceId = ? AND type IN ('belanja','penjualan')", "ord_seed_08"),
    ).toBe(2);
  });

  it("alur transfer: admin verifikasi -> mitra siap -> selesai (biaya admin Plus Rp500, poin 1 porsi)", () => {
    // ord_seed_09: Siti, Warung Bu Sari (Plus), transfer, menunggu_verifikasi, 1 porsi nasi goreng.
    const sitiBefore = getUser("usr_siti").points;
    const sariBefore = getUser("usr_mitra_sari").points;
    const stockBefore = getProduct("prd_nasi_goreng").stock;

    const verified = transitionOrder(ADMIN_ORDER_ACTOR, "ord_seed_09", "diproses", "Bukti transfer valid");
    expect(verified.order.status).toBe("diproses");
    expect(verified.order.paymentVerified).toBe(1);
    expect(verified.order.paymentVerifiedAt).not.toBeNull();
    expect(verified.order.paidAt).not.toBeNull();
    expect(countRows("SELECT COUNT(*) AS c FROM audit_logs WHERE action = 'order_diproses' AND targetId = ?", "ord_seed_09")).toBe(1);

    // Admin tidak bisa melompati tahap siap.
    expectAppError(() => transitionOrder(ADMIN_ORDER_ACTOR, "ord_seed_09", "selesai"), "INVALID_TRANSITION");

    expect(transitionOrder(SARI_ACTOR, "ord_seed_09", "siap").order.status).toBe("siap");
    const done = transitionOrder(SARI_ACTOR, "ord_seed_09", "selesai");
    expect(done.order.status).toBe("selesai");
    expect(done.order.pointsAwarded).toBe(1);
    expect(done.order.adminFeeTotal).toBe(500); // 1 porsi × Rp500 (Plus)
    expect(getUser("usr_siti").points).toBe(sitiBefore + 5);
    expect(getUser("usr_mitra_sari").points).toBe(sariBefore + 10);
    // Stok seed tidak dipotong saat seeding; penyelesaian tidak mengubah stok.
    expect(getProduct("prd_nasi_goreng").stock).toBe(stockBefore);
  });

  it("mitra wajib menulis alasan penolakan; penolakan mengembalikan stok tanpa refund saldo", () => {
    // ord_seed_09: transfer menunggu_verifikasi, belum dibayar/terverifikasi.
    const stockBefore = getProduct("prd_nasi_goreng").stock;
    const budiBalance = getUser("usr_siti").balance;

    expectAppError(() => transitionOrder(SARI_ACTOR, "ord_seed_09", "ditolak"), "NOTE_REQUIRED");
    expectAppError(() => transitionOrder(SARI_ACTOR, "ord_seed_09", "ditolak", "  "), "NOTE_REQUIRED");
    expectAppError(() => transitionOrder(SARI_ACTOR, "ord_seed_09", "ditolak", "no"), "NOTE_REQUIRED");
    expect(getOrder("ord_seed_09").status).toBe("menunggu_verifikasi");

    const rejected = transitionOrder(SARI_ACTOR, "ord_seed_09", "ditolak", "Bukti transfer tidak sesuai nominal");
    expect(rejected.order.status).toBe("ditolak");
    expect(rejected.order.cancelledAt).not.toBeNull();
    expect(getProduct("prd_nasi_goreng").stock).toBe(stockBefore + 1);
    expect(getUser("usr_siti").balance).toBe(budiBalance);
    expect(countRows("SELECT COUNT(*) AS c FROM wallet_transactions WHERE referenceId = ? AND type = 'refund'", "ord_seed_09")).toBe(0);

    const event = getDb()
      .prepare("SELECT actorRole, action, note FROM order_events WHERE orderId = ? ORDER BY rowid DESC LIMIT 1")
      .get("ord_seed_09") as unknown as { actorRole: string; action: string; note: string };
    expect(event).toMatchObject({ actorRole: "mitra", action: "pesanan_ditolak", note: "Bukti transfer tidak sesuai nominal" });

    // Final: tidak dapat diverifikasi lagi.
    expectAppError(() => transitionOrder(SARI_ACTOR, "ord_seed_09", "diproses"), "ORDER_FINAL");
    expectAppError(() => transitionOrder(ADMIN_ORDER_ACTOR, "ord_seed_09", "diproses"), "ORDER_FINAL");
  });

  it("pelanggan dapat membatalkan pesanan transfer yang belum dibayar; admin juga dapat membatalkannya", () => {
    // ord_seed_10 milik Siti: transfer menunggu_pembayaran, 2 bayam + 1 pisang.
    const bayamBefore = getProduct("prd_bayam").stock;
    const pisangBefore = getProduct("prd_pisang").stock;
    const sitiBalance = getUser("usr_siti").balance;

    // Mitra tidak dapat memverifikasi pesanan yang belum ada bukti.
    expectAppError(() => transitionOrder(KOPI_ACTOR, "ord_seed_10", "dibatalkan"), "FORBIDDEN");
    expectAppError(() => transitionOrder(getUser("usr_mitra_sayur"), "ord_seed_10", "diproses"), "INVALID_TRANSITION");

    const cancelled = transitionOrder(SITI_ACTOR, "ord_seed_10", "dibatalkan");
    expect(cancelled.order.status).toBe("dibatalkan");
    expect(cancelled.order.cancelledAt).not.toBeNull();
    expect(getProduct("prd_bayam").stock).toBe(bayamBefore + 2);
    expect(getProduct("prd_pisang").stock).toBe(pisangBefore + 1);
    expect(getUser("usr_siti").balance).toBe(sitiBalance);
    expect(countRows("SELECT COUNT(*) AS c FROM wallet_transactions WHERE referenceId = ? AND type = 'refund'", "ord_seed_10")).toBe(0);
    expectAppError(() => transitionOrder(ADMIN_ORDER_ACTOR, "ord_seed_10", "dibatalkan"), "ORDER_FINAL");
  });

  it("admin dapat membatalkan pesanan transfer yang belum dibayar dan stok kembali", () => {
    const bayamBefore = getProduct("prd_bayam").stock;
    const pisangBefore = getProduct("prd_pisang").stock;
    // ord_seed_10 milik Siti: transfer menunggu_pembayaran.
    const result = transitionOrder(ADMIN_ORDER_ACTOR, "ord_seed_10", "dibatalkan", "Pembeli tidak kunjung membayar");
    expect(result.order.status).toBe("dibatalkan");
    expect(getProduct("prd_bayam").stock).toBe(bayamBefore + 2);
    expect(getProduct("prd_pisang").stock).toBe(pisangBefore + 1);
    expect(countRows("SELECT COUNT(*) AS c FROM audit_logs WHERE action = 'order_dibatalkan' AND targetId = ?", "ord_seed_10")).toBe(1);
    expectAppError(() => transitionOrder(ADMIN_ORDER_ACTOR, "ord_seed_10", "dibatalkan"), "ORDER_FINAL");
  });
});

describe("pembatalan pesanan berbayar saldo", () => {
  it("admin membatalkan pesanan saldo: refund saldo, poin kembali, stok kembali; pelanggan tidak dapat membatalkan sendiri", () => {
    const budiBefore = getUser("usr_budi");
    const stockBefore = getProduct("prd_nasi_goreng").stock;
    const result = checkout("usr_budi", {
      items: [{ productId: "prd_nasi_goreng", qty: 2 }],
      redeemBlocks: 1,
      paymentMethod: "saldo",
    });
    const orderId = result.orders[0].id;
    expect(result.totals).toEqual({ subtotal: 30000, discount: 1000, total: 29000, pointsUsed: 300 });
    expect(getOrder(orderId).status).toBe("diproses");
    expect(getUser("usr_budi").balance).toBe(budiBefore.balance - 29000);
    expect(getUser("usr_budi").points).toBe(budiBefore.points - 300);
    expect(getProduct("prd_nasi_goreng").stock).toBe(stockBefore - 2);

    // Pelanggan tidak dapat membatalkan pesanan yang sudah terverifikasi.
    expectAppError(() => transitionOrder(BUDI_ACTOR, orderId, "dibatalkan"), "INVALID_TRANSITION");

    // Mitra tidak dapat membatalkan langsung dari status diproses.
    expectAppError(() => transitionOrder(SARI_ACTOR, orderId, "dibatalkan"), "INVALID_TRANSITION");

    const cancelled = transitionOrder(ADMIN_ORDER_ACTOR, orderId, "dibatalkan");
    expect(cancelled.order.status).toBe("dibatalkan");
    expect(cancelled.order.cancelledAt).not.toBeNull();

    // Refund saldo & poin, stok pulih.
    expect(getUser("usr_budi").balance).toBe(budiBefore.balance);
    expect(getUser("usr_budi").points).toBe(budiBefore.points);
    expect(getProduct("prd_nasi_goreng").stock).toBe(stockBefore);

    const refund = getDb()
      .prepare("SELECT amount, balanceAfter FROM wallet_transactions WHERE referenceId = ? AND type = 'refund'")
      .all(orderId) as unknown as { amount: number; balanceAfter: number }[];
    expect(refund).toHaveLength(1);
    expect(refund[0]).toEqual({ amount: 29000, balanceAfter: budiBefore.balance });
    const pointRefund = getDb()
      .prepare("SELECT amount FROM point_transactions WHERE referenceId = ? AND type = 'refund'")
      .all(orderId) as unknown as { amount: number }[];
    expect(pointRefund).toHaveLength(1);
    expect(pointRefund[0].amount).toBe(300);

    // Tidak dapat dibatalkan dua kali (tidak ada double refund).
    expectAppError(() => transitionOrder(ADMIN_ORDER_ACTOR, orderId, "dibatalkan"), "ORDER_FINAL");
    expect(getUser("usr_budi").balance).toBe(budiBefore.balance);
    expect(getUser("usr_budi").points).toBe(budiBefore.points);
    expect(getProduct("prd_nasi_goreng").stock).toBe(stockBefore);

    // Pesanan final juga tidak dapat diselesaikan.
    expectAppError(() => transitionOrder(SARI_ACTOR, orderId, "selesai"), "ORDER_FINAL");
  });

  it("menolak pesanan saldo yang sudah diproses (admin) menolak dengan alasan dan me-refund penuh", () => {
    const budiBefore = getUser("usr_budi");
    const stockBefore = getProduct("prd_es_jeruk").stock;
    const result = checkout("usr_budi", {
      items: [{ productId: "prd_es_jeruk", qty: 2 }],
      paymentMethod: "saldo",
    });
    const orderId = result.orders[0].id;
    expect(result.totals.total).toBe(16000);

    expectAppError(() => transitionOrder(ADMIN_ORDER_ACTOR, orderId, "ditolak"), "NOTE_REQUIRED");
    const rejected = transitionOrder(ADMIN_ORDER_ACTOR, orderId, "ditolak", "Stok ternyata kosong");
    expect(rejected.order.status).toBe("ditolak");
    expect(getUser("usr_budi").balance).toBe(budiBefore.balance);
    expect(getUser("usr_budi").points).toBe(budiBefore.points);
    expect(getProduct("prd_es_jeruk").stock).toBe(stockBefore);
    expect(countRows("SELECT COUNT(*) AS c FROM wallet_transactions WHERE referenceId = ? AND type = 'refund'", orderId)).toBe(1);
  });
});

describe("promosi produk unggulan, slot bonus, dan penukaran poin", () => {
  it("mitra Plus (1 slot): slot penuh ditolak; setelah satu dilepas, produk lain dapat dipromosikan hingga masa langganan", () => {
    const sari = getUser("usr_mitra_sari");
    expect(getPlanLimits(sari).bannerSlots).toBe(1);
    expect(getProduct("prd_nasi_goreng").isHighlighted).toBe(1);

    expectAppError(() => toggleProductHighlight("usr_mitra_sari", "prd_nasi_ayam", true), "SLOT_FULL");
    expectAppError(() => toggleProductHighlight("usr_budi", "prd_nasi_ayam", true), "FORBIDDEN");
    expectAppError(() => toggleProductHighlight("usr_mitra_sari", "prd_kopi_susu", true), "PRODUCT_NOT_FOUND");
    expectAppError(() => toggleProductHighlight("usr_mitra_sari", "prd_tidak_ada", true), "PRODUCT_NOT_FOUND");

    const off = toggleProductHighlight("usr_mitra_sari", "prd_nasi_goreng", false);
    expect(off.isHighlighted).toBe(0);
    expect(off.promotionExpiresAt).toBeNull();

    const on = toggleProductHighlight("usr_mitra_sari", "prd_nasi_ayam", true);
    expect(on.isHighlighted).toBe(1);
    expect(on.promotionExpiresAt).toBe(sari.plusExpiresAt);
    expect(getPlanLimits(sari).bannerSlots).toBe(1);

    // Mengaktifkan ulang produk yang sudah dipromosikan tidak memakan slot baru / tidak error.
    const again = toggleProductHighlight("usr_mitra_sari", "prd_nasi_ayam", true);
    expect(again.isHighlighted).toBe(1);

    // Produk nonaktif tidak dapat dipromosikan.
    getDb().prepare("UPDATE products SET status = 'Nonaktif' WHERE id = ?").run("prd_nasi_goreng");
    expectAppError(() => toggleProductHighlight("usr_mitra_sari", "prd_nasi_goreng", true), "PRODUCT_INACTIVE");
  });

  it("menukar poin untuk slot bonus: 250 poin (banner) & 200 poin (plusgo), hanya untuk Plus/Go aktif", () => {
    // Mitra reguler tidak dapat menukar slot.
    expect(getEffectivePlan(getUser("usr_mitra_sayur"), new Date())).toBe("reguler");
    expectAppError(() => redeemSlot("usr_mitra_sayur", "banner"), "PLAN_REQUIRED");
    expectAppError(() => redeemSlot("usr_mitra_sayur", "plusgo"), "PLAN_REQUIRED");
    expectAppError(() => redeemSlot("usr_budi", "banner"), "FORBIDDEN");

    // Sari: Plus aktif. Lepas promosi lama dulu agar slot terpakai = 0.
    toggleProductHighlight("usr_mitra_sari", "prd_nasi_goreng", false);
    const sariBefore = getUser("usr_mitra_sari").points;
    expect(sariBefore).toBeGreaterThanOrEqual(450);

    const banner = redeemSlot("usr_mitra_sari", "banner");
    expect(banner.cost).toBe(250);
    expect(banner.totalSlots).toBe(2);
    expect(getUser("usr_mitra_sari").points).toBe(sariBefore - 250);
    expect(getUser("usr_mitra_sari").bonusBannerSlots).toBe(1);

    const plusgo = redeemSlot("usr_mitra_sari", "plusgo");
    expect(plusgo.cost).toBe(200);
    expect(plusgo.totalSlots).toBe(3);
    expect(getUser("usr_mitra_sari").points).toBe(sariBefore - 450);
    expect(getUser("usr_mitra_sari").bonusPlusGoSlots).toBe(1);

    // Ledger poin tercatat untuk kedua penukaran.
    const redeemTx = getDb()
      .prepare("SELECT amount, referenceId FROM point_transactions WHERE userId = ? AND type = 'redeem_slot' ORDER BY rowid ASC")
      .all("usr_mitra_sari") as unknown as { amount: number; referenceId: string }[];
    expect(redeemTx).toEqual([
      { amount: -250, referenceId: "banner" },
      { amount: -200, referenceId: "plusgo" },
    ]);

    // Tiga slot tersedia: bisa mempromosikan 3 produk sekaligus, produk ke-4 ditolak.
    expect(toggleProductHighlight("usr_mitra_sari", "prd_nasi_goreng", true).isHighlighted).toBe(1);
    expect(toggleProductHighlight("usr_mitra_sari", "prd_nasi_ayam", true).isHighlighted).toBe(1);
    expect(toggleProductHighlight("usr_mitra_sari", "prd_es_teh", true).isHighlighted).toBe(1);
    expectAppError(() => toggleProductHighlight("usr_mitra_sari", "prd_bakso", true), "SLOT_FULL");
  });

  it("menolak penukaran slot bila poin tidak cukup tanpa mengurangi poin", () => {
    // Kopi (Go, 2 slot): 300 poin. Tukar plusgo (200) berhasil, lalu banner (250) gagal.
    const kopiBefore = getUser("usr_mitra_kopi").points;
    expect(kopiBefore).toBe(300);
    const first = redeemSlot("usr_mitra_kopi", "plusgo");
    expect(first.cost).toBe(200);
    expect(first.totalSlots).toBe(3);
    expect(getUser("usr_mitra_kopi").points).toBe(100);

    expectAppError(() => redeemSlot("usr_mitra_kopi", "banner"), "INSUFFICIENT_POINTS");
    expect(getUser("usr_mitra_kopi").points).toBe(100);
    expect(getUser("usr_mitra_kopi").bonusBannerSlots).toBe(0);
    expect(getUser("usr_mitra_kopi").bonusPlusGoSlots).toBe(1);
  });

  it("admin dapat mencabut promosi produk mana pun dan tercatat di audit log", () => {
    expect(getProduct("prd_kopi_susu").isHighlighted).toBe(1);
    adminRemoveHighlight(ADMIN_ACTOR, "prd_kopi_susu");
    const product = getProduct("prd_kopi_susu");
    expect(product.isHighlighted).toBe(0);
    expect(product.promotionExpiresAt).toBeNull();
    expect(countRows("SELECT COUNT(*) AS c FROM audit_logs WHERE action = 'promosi_dicabut' AND targetId = ?", "prd_kopi_susu")).toBe(1);
    expectAppError(() => adminRemoveHighlight(ADMIN_ACTOR, "prd_tidak_ada"), "PRODUCT_NOT_FOUND");
  });
});

describe("maintenance: langganan kedaluwarsa, banner turun, sesi & membership", () => {
  it("menonaktifkan Plus/Go yang lewat masa aktif, mencabut banner mitra, dan menyelesaikan membership kedaluwarsa", () => {
    const db = getDb();
    const now = Date.now();
    const past = new Date(now - DAY).toISOString();
    const future = new Date(now + 10 * DAY).toISOString();

    // Sari (Plus) & Kopi (Go) dibuat kedaluwarsa; banner produk mereka masih bertanggal masa depan.
    db.prepare("UPDATE users SET plusExpiresAt = ? WHERE id = ?").run(past, "usr_mitra_sari");
    db.prepare("UPDATE users SET goExpiresAt = ? WHERE id = ?").run(past, "usr_mitra_kopi");
    expect(getProduct("prd_nasi_goreng").isHighlighted).toBe(1);
    expect(getProduct("prd_kopi_susu").isHighlighted).toBe(1);

    // Membership: satu lewat waktu, satu masih aktif, satu sudah kedaluwarsa.
    db.prepare(
      "INSERT INTO memberships (id, userId, plan, price, durationDays, startsAt, endsAt, status, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ).run("mem_test_past", "usr_mitra_sari", "plus", 15000, 7, new Date(now - 8 * DAY).toISOString(), past, "aktif", new Date(now - 8 * DAY).toISOString());
    db.prepare(
      "INSERT INTO memberships (id, userId, plan, price, durationDays, startsAt, endsAt, status, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ).run("mem_test_future", "usr_mitra_kopi", "go", 50000, 30, new Date(now - 1 * DAY).toISOString(), future, "aktif", new Date(now - 1 * DAY).toISOString());
    db.prepare(
      "INSERT INTO memberships (id, userId, plan, price, durationDays, startsAt, endsAt, status, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ).run("mem_test_old", "usr_mitra_sayur", "plus", 15000, 7, new Date(now - 20 * DAY).toISOString(), new Date(now - 13 * DAY).toISOString(), "kedaluwarsa", new Date(now - 20 * DAY).toISOString());

    // Sesi: satu kedaluwarsa, satu masih berlaku.
    db.prepare("INSERT INTO sessions (token, userId, expiresAt, createdAt) VALUES (?, ?, ?, ?)").run("tok_past", "usr_budi", past, past);
    db.prepare("INSERT INTO sessions (token, userId, expiresAt, createdAt) VALUES (?, ?, ?, ?)").run("tok_future", "usr_budi", future, new Date(now).toISOString());

    runMaintenance(true);

    const sari = getUser("usr_mitra_sari");
    expect(sari.isPlus).toBe(0);
    expect(sari.plusExpiresAt).toBeNull();
    expect(getEffectivePlan(sari, new Date())).toBe("reguler");
    expect(getPlanLimits(sari, new Date())).toMatchObject({ plan: "reguler", bannerSlots: 0, adminFeePerPortion: 1000, aiDailyLimit: 2 });

    const kopi = getUser("usr_mitra_kopi");
    expect(kopi.isGo).toBe(0);
    expect(kopi.goExpiresAt).toBeNull();
    expect(getEffectivePlan(kopi, new Date())).toBe("reguler");

    // Banner produk mitra yang langganannya berakhir ikut dicabut.
    const nasiGoreng = getProduct("prd_nasi_goreng");
    expect(nasiGoreng.isHighlighted).toBe(0);
    expect(nasiGoreng.promotionExpiresAt).toBeNull();
    const kopiSusu = getProduct("prd_kopi_susu");
    expect(kopiSusu.isHighlighted).toBe(0);
    expect(kopiSusu.promotionExpiresAt).toBeNull();

    // Membership: yang lewat waktu menjadi kedaluwarsa; yang masih aktif tidak berubah.
    const statusOf = (id: string) =>
      (db.prepare("SELECT status FROM memberships WHERE id = ?").get(id) as unknown as { status: string }).status;
    expect(statusOf("mem_test_past")).toBe("kedaluwarsa");
    expect(statusOf("mem_test_future")).toBe("aktif");
    expect(statusOf("mem_test_old")).toBe("kedaluwarsa");

    // Sesi kedaluwarsa dibersihkan, sesi aktif dipertahankan.
    expect(countRows("SELECT COUNT(*) AS c FROM sessions WHERE token = ?", "tok_past")).toBe(0);
    expect(countRows("SELECT COUNT(*) AS c FROM sessions WHERE token = ?", "tok_future")).toBe(1);

    // Mitra yang turun ke Reguler tidak dapat mempromosikan produk lagi.
    expectAppError(() => toggleProductHighlight("usr_mitra_sari", "prd_nasi_goreng", true), "PLAN_REQUIRED");

    // Waktu maintenance terakhir tercatat untuk status sistem.
    expect(getMaintenanceInfo().lastRunAt).not.toBeNull();
  });

  it("mitra dengan langganan aktif tetap mempertahankan banner; hanya banner yang masa promosinya habis yang dicabut", () => {
    const db = getDb();
    const now = Date.now();
    const past = new Date(now - HOUR).toISOString();

    // Sari masih Plus aktif (sisa 5 hari). Tandai nasi ayam sebagai banner yang masa promosinya sudah lewat.
    db.prepare("UPDATE products SET isHighlighted = 1, promotionExpiresAt = ? WHERE id = ?").run(past, "prd_nasi_ayam");

    runMaintenance(true);

    expect(getUser("usr_mitra_sari").isPlus).toBe(1);
    expect(getProduct("prd_nasi_ayam").isHighlighted).toBe(0);
    expect(getProduct("prd_nasi_ayam").promotionExpiresAt).toBeNull();
    // Banner nasi goreng masih dalam masa promosi -> dipertahankan.
    expect(getProduct("prd_nasi_goreng").isHighlighted).toBe(1);
    expect(getProduct("prd_nasi_goreng").promotionExpiresAt).not.toBeNull();
    expect(getUser("usr_mitra_kopi").isGo).toBe(1);
    expect(getProduct("prd_kopi_susu").isHighlighted).toBe(1);
  });
});
