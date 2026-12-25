import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/lib/db/connection";
import { checkout } from "@/services/checkout.service";
import { runMaintenance } from "@/services/maintenance.service";
import { transitionOrder, uploadOrderProof } from "@/services/order.service";
import {
  SITI_ACTOR,
  addCartItem,
  closeTestDb,
  countRows,
  expectAppError,
  freshSeededDb,
  getOrder,
  getProduct,
  getUser,
  setBalance,
} from "./helpers";

beforeEach(() => {
  freshSeededDb();
});

afterAll(() => {
  closeTestDb();
});

describe("checkout saldo multi-toko", () => {
  it("memotong stok, saldo, dan poin; membuat satu pesanan per toko; mengosongkan keranjang", () => {
    const db = getDb();
    const budiBefore = getUser("usr_budi");
    const sariPointsBefore = getUser("usr_mitra_sari").points;
    const ordersBefore = countRows("SELECT COUNT(*) AS c FROM orders");
    addCartItem("usr_budi", "prd_nasi_goreng", 2);
    addCartItem("usr_budi", "prd_kopi_susu", 1);

    // Subtotal: 2 × 15.000 (Warung Bu Sari) + 1 × 18.000 (Kopi & Roti Teras) = 48.000.
    // Budi punya 425 poin -> maksimal 1 blok (300 poin = Rp1.000) meskipun meminta 5 blok.
    const result = checkout("usr_budi", {
      items: [
        { productId: "prd_nasi_goreng", qty: 2 },
        { productId: "prd_kopi_susu", qty: 1 },
      ],
      redeemBlocks: 5,
      paymentMethod: "saldo",
    });

    expect(result.totals).toEqual({ subtotal: 48000, discount: 1000, total: 47000, pointsUsed: 300 });
    expect(result.orders).toHaveLength(2);
    expect(result.orders[0]).toMatchObject({ storeName: "Warung Bu Sari", totalPrice: 29375, status: "diproses" });
    expect(result.orders[1]).toMatchObject({ storeName: "Kopi & Roti Teras", totalPrice: 17625, status: "diproses" });
    for (const order of result.orders) {
      expect(order.orderNumber).toMatch(/^TU-\d{6}-[A-Z0-9]{4}$/);
    }

    // Diskon 1.000 dibagi proporsional: 625 untuk toko pertama (30.000/48.000), 375 untuk toko kedua.
    const first = getOrder(result.orders[0].id);
    const second = getOrder(result.orders[1].id);
    expect(first).toMatchObject({
      userId: "usr_budi",
      mitraId: "usr_mitra_sari",
      subtotal: 30000,
      discount: 625,
      pointsUsed: 300,
      totalPrice: 29375,
      status: "diproses",
      paymentMethod: "saldo",
      paymentVerified: 1,
      paymentProofUrl: "[Dibayar via Saldo TerasUsaha]",
      expiresAt: null,
    });
    expect(first.paidAt).not.toBeNull();
    expect(second).toMatchObject({
      mitraId: "usr_mitra_kopi",
      subtotal: 18000,
      discount: 375,
      pointsUsed: 0,
      totalPrice: 17625,
      status: "diproses",
      paymentVerified: 1,
      expiresAt: null,
    });
    // Total diskon & poin per pesanan konsisten dengan total checkout.
    expect(first.discount + second.discount).toBe(result.totals.discount);
    expect(first.pointsUsed + second.pointsUsed).toBe(result.totals.pointsUsed);
    expect(first.subtotal + second.subtotal).toBe(result.totals.subtotal);
    expect(first.totalPrice + second.totalPrice).toBe(result.totals.total);

    // Stok berkurang tepat sebesar kuantitas yang dibeli.
    expect(getProduct("prd_nasi_goreng").stock).toBe(38);
    expect(getProduct("prd_kopi_susu").stock).toBe(39);

    // Poin & saldo pembeli.
    const budiAfter = getUser("usr_budi");
    expect(budiAfter.points).toBe(budiBefore.points - 300);
    expect(budiAfter.points).toBe(125);
    expect(budiAfter.balance).toBe(budiBefore.balance - 47000);
    expect(getUser("usr_mitra_sari").points).toBe(sariPointsBefore);

    // Keranjang dikosongkan; pesanan & item tercatat.
    expect(countRows("SELECT COUNT(*) AS c FROM cart_items WHERE userId = ?", "usr_budi")).toBe(0);
    expect(countRows("SELECT COUNT(*) AS c FROM orders")).toBe(ordersBefore + 2);
    expect(countRows("SELECT COUNT(*) AS c FROM order_items WHERE orderId = ?", first.id)).toBe(1);

    // Ledger saldo: dua debit pembayaran; ledger poin: satu redeem.
    const walletDebits = db
      .prepare("SELECT amount, referenceId FROM wallet_transactions WHERE userId = ? AND type = 'pembayaran' AND referenceType = 'order'")
      .all("usr_budi") as unknown as { amount: number; referenceId: string }[];
    const newDebits = walletDebits.filter((w) => w.referenceId === first.id || w.referenceId === second.id);
    expect(newDebits).toHaveLength(2);
    expect(newDebits.map((w) => w.amount).sort((a, b) => a - b)).toEqual([-29375, -17625]);
    const redeem = db
      .prepare("SELECT amount FROM point_transactions WHERE userId = ? AND type = 'redeem_diskon' AND referenceId = ?")
      .get("usr_budi", `${first.id},${second.id}`) as unknown as { amount: number } | undefined;
    expect(redeem?.amount).toBe(-300);

    // Audit log checkout tercatat.
    expect(countRows("SELECT COUNT(*) AS c FROM audit_logs WHERE action = 'checkout' AND targetId = ?", `${first.id},${second.id}`)).toBe(1);
  });

  it("menggabungkan item duplikat dan menolak jumlah melebihi batas", () => {
    const result = checkout("usr_budi", {
      items: [
        { productId: "prd_es_teh", qty: 2 },
        { productId: "prd_es_teh", qty: 1 },
      ],
      paymentMethod: "transfer",
    });
    expect(result.orders).toHaveLength(1);
    expect(result.orders[0].status).toBe("menunggu_pembayaran");
    expect(getProduct("prd_es_teh").stock).toBe(97);

    expectAppError(
      () =>
        checkout("usr_budi", {
          items: [
            { productId: "prd_es_teh", qty: 60 },
            { productId: "prd_es_teh", qty: 40 },
          ],
          paymentMethod: "saldo",
        }),
      "QTY_LIMIT",
    );

    expectAppError(() => checkout("usr_budi", { items: [], paymentMethod: "saldo" }), "EMPTY_CART");
    expectAppError(
      () =>
        checkout("usr_budi", {
          items: [{ productId: "prd_es_teh", qty: 1 }],
          paymentMethod: "kartu" as unknown as "saldo",
        }),
      "INVALID_PAYMENT",
    );
    expectAppError(
      () =>
        checkout("usr_budi", {
          items: [{ productId: "prd_es_teh", qty: 1 }],
          paymentMethod: "transfer",
          proofUrl: "javascript:alert(1)",
        }),
      "INVALID_PROOF",
    );
  });
});

describe("checkout gagal harus rollback menyeluruh (atomik)", () => {
  it("stok tidak cukup: tidak ada stok, saldo, poin, pesanan, atau keranjang yang berubah", () => {
    const budiBefore = getUser("usr_budi");
    const ordersBefore = countRows("SELECT COUNT(*) AS c FROM orders");
    const walletBefore = countRows("SELECT COUNT(*) AS c FROM wallet_transactions");
    const pointsTxBefore = countRows("SELECT COUNT(*) AS c FROM point_transactions");
    const orderItemsBefore = countRows("SELECT COUNT(*) AS c FROM order_items");
    addCartItem("usr_budi", "prd_nasi_goreng", 2);
    addCartItem("usr_budi", "prd_pisang", 11);

    // Stok pisang hanya 10. Item nasi goreng (stok cukup) diproses lebih dulu lalu harus ikut di-rollback.
    expectAppError(
      () =>
        checkout("usr_budi", {
          items: [
            { productId: "prd_nasi_goreng", qty: 2 },
            { productId: "prd_pisang", qty: 11 },
          ],
          redeemBlocks: 1,
          paymentMethod: "saldo",
        }),
      "INSUFFICIENT_STOCK",
    );

    expect(getProduct("prd_nasi_goreng").stock).toBe(40);
    expect(getProduct("prd_pisang").stock).toBe(10);
    expect(getUser("usr_budi").points).toBe(budiBefore.points);
    expect(getUser("usr_budi").balance).toBe(budiBefore.balance);
    expect(countRows("SELECT COUNT(*) AS c FROM orders")).toBe(ordersBefore);
    expect(countRows("SELECT COUNT(*) AS c FROM order_items")).toBe(orderItemsBefore);
    expect(countRows("SELECT COUNT(*) AS c FROM wallet_transactions")).toBe(walletBefore);
    expect(countRows("SELECT COUNT(*) AS c FROM point_transactions")).toBe(pointsTxBefore);
    expect(countRows("SELECT COUNT(*) AS c FROM cart_items WHERE userId = ?", "usr_budi")).toBe(2);
  });

  it("saldo tidak cukup: stok & poin yang sempat diproses dikembalikan, pesanan tidak dibuat", () => {
    setBalance("usr_budi", 1000);
    const ordersBefore = countRows("SELECT COUNT(*) AS c FROM orders");
    addCartItem("usr_budi", "prd_nasi_goreng", 1);

    expectAppError(
      () =>
        checkout("usr_budi", {
          items: [{ productId: "prd_nasi_goreng", qty: 1 }],
          redeemBlocks: 1,
          paymentMethod: "saldo",
        }),
      "INSUFFICIENT_BALANCE",
    );

    expect(getProduct("prd_nasi_goreng").stock).toBe(40);
    expect(getUser("usr_budi").points).toBe(425);
    expect(getUser("usr_budi").balance).toBe(1000);
    expect(countRows("SELECT COUNT(*) AS c FROM orders")).toBe(ordersBefore);
    expect(countRows("SELECT COUNT(*) AS c FROM cart_items WHERE userId = ?", "usr_budi")).toBe(1);
  });

  it("menolak toko tutup, produk nonaktif, produk habis, dan toko tidak aktif", () => {
    const db = getDb();
    const ordersBefore = countRows("SELECT COUNT(*) AS c FROM orders");

    db.prepare("UPDATE users SET isClosed = 1 WHERE id = ?").run("usr_mitra_sari");
    expectAppError(
      () => checkout("usr_budi", { items: [{ productId: "prd_nasi_goreng", qty: 1 }], paymentMethod: "saldo" }),
      "STORE_CLOSED",
    );
    db.prepare("UPDATE users SET isClosed = 0 WHERE id = ?").run("usr_mitra_sari");

    db.prepare("UPDATE products SET status = 'Nonaktif' WHERE id = ?").run("prd_nasi_goreng");
    expectAppError(
      () => checkout("usr_budi", { items: [{ productId: "prd_nasi_goreng", qty: 1 }], paymentMethod: "saldo" }),
      "PRODUCT_UNAVAILABLE",
    );
    db.prepare("UPDATE products SET status = 'Tersedia' WHERE id = ?").run("prd_nasi_goreng");

    db.prepare("UPDATE products SET stock = 0, status = 'Habis' WHERE id = ?").run("prd_bayam");
    expectAppError(
      () => checkout("usr_budi", { items: [{ productId: "prd_bayam", qty: 1 }], paymentMethod: "saldo" }),
      "OUT_OF_STOCK",
    );

    db.prepare("UPDATE users SET status = 'suspended' WHERE id = ?").run("usr_mitra_kopi");
    expectAppError(
      () => checkout("usr_budi", { items: [{ productId: "prd_kopi_susu", qty: 1 }], paymentMethod: "saldo" }),
      "STORE_UNAVAILABLE",
    );

    expect(getProduct("prd_nasi_goreng").stock).toBe(40);
    expect(countRows("SELECT COUNT(*) AS c FROM orders")).toBe(ordersBefore);
  });

  it("akun nonaktif tidak dapat checkout", () => {
    getDb().prepare("UPDATE users SET status = 'suspended' WHERE id = ?").run("usr_budi");
    expectAppError(
      () => checkout("usr_budi", { items: [{ productId: "prd_es_teh", qty: 1 }], paymentMethod: "saldo" }),
      "USER_NOT_FOUND",
    );
    expect(getProduct("prd_es_teh").stock).toBe(100);
  });
});

describe("checkout transfer, bukti, dan kedaluwarsa 30 menit", () => {
  it("transfer tanpa bukti: menunggu_pembayaran dengan batas waktu 30 menit, lalu dibatalkan otomatis & stok/poin kembali", () => {
    addCartItem("usr_budi", "prd_es_teh", 2);
    const budiBefore = getUser("usr_budi");
    const startedAt = Date.now();
    const result = checkout("usr_budi", {
      items: [{ productId: "prd_es_teh", qty: 2 }],
      redeemBlocks: 1,
      paymentMethod: "transfer",
    });
    const order = getOrder(result.orders[0].id);

    expect(result.totals).toEqual({ subtotal: 10000, discount: 1000, total: 9000, pointsUsed: 300 });
    expect(order).toMatchObject({
      status: "menunggu_pembayaran",
      paymentMethod: "transfer",
      paymentProofUrl: null,
      paymentVerified: 0,
      pointsAwarded: 0,
      subtotal: 10000,
      discount: 1000,
      totalPrice: 9000,
      pointsUsed: 300,
    });
    expect(order.expiresAt).not.toBeNull();
    const expiresInMs = new Date(order.expiresAt as string).getTime() - startedAt;
    expect(expiresInMs).toBeGreaterThan(29 * 60_000);
    expect(expiresInMs).toBeLessThan(31 * 60_000);
    expect(order.paidAt).toBeNull();

    // Poin sudah dipotong, saldo tidak tersentuh, stok berkurang, keranjang kosong.
    expect(getUser("usr_budi").points).toBe(budiBefore.points - 300);
    expect(getUser("usr_budi").balance).toBe(budiBefore.balance);
    expect(getProduct("prd_es_teh").stock).toBe(98);
    expect(countRows("SELECT COUNT(*) AS c FROM cart_items WHERE userId = ?", "usr_budi")).toBe(0);

    // Belum kedaluwarsa: maintenance tidak membatalkan.
    runMaintenance(true);
    expect(getOrder(order.id).status).toBe("menunggu_pembayaran");

    // Lewati batas waktu -> maintenance membatalkan dan mengembalikan stok + poin.
    getDb().prepare("UPDATE orders SET expiresAt = ? WHERE id = ?").run(new Date(Date.now() - 60_000).toISOString(), order.id);
    runMaintenance(true);

    const expired = getOrder(order.id);
    expect(expired.status).toBe("dibatalkan");
    expect(expired.cancelledAt).not.toBeNull();
    expect(getProduct("prd_es_teh").stock).toBe(100);
    expect(getUser("usr_budi").points).toBe(budiBefore.points);
    expect(getUser("usr_budi").balance).toBe(budiBefore.balance);
    expect(countRows("SELECT COUNT(*) AS c FROM wallet_transactions WHERE referenceId = ? AND type = 'refund'", order.id)).toBe(0);
    const refundPoints = getDb()
      .prepare("SELECT amount FROM point_transactions WHERE referenceId = ? AND type = 'refund'")
      .get(order.id) as unknown as { amount: number } | undefined;
    expect(refundPoints?.amount).toBe(300);

    const event = getDb()
      .prepare("SELECT actorRole, action, toStatus, note FROM order_events WHERE orderId = ? ORDER BY rowid DESC LIMIT 1")
      .get(order.id) as unknown as { actorRole: string; action: string; toStatus: string; note: string };
    expect(event).toMatchObject({ actorRole: "system", action: "pesanan_dibatalkan", toStatus: "dibatalkan" });
    expect(event.note).toContain("30 menit");
  });

  it("transfer dengan bukti saat checkout langsung menunggu_verifikasi", () => {
    const result = checkout("usr_siti", {
      items: [{ productId: "prd_es_jeruk", qty: 1 }],
      paymentMethod: "transfer",
      proofUrl: "/api/files/proofs/bukti-transfer.jpg",
      note: "Tolong dibungkus rapi",
    });
    const order = getOrder(result.orders[0].id);
    expect(order.status).toBe("menunggu_verifikasi");
    expect(order.paymentProofUrl).toBe("/api/files/proofs/bukti-transfer.jpg");
    expect(order.paymentVerified).toBe(0);
    expect(order.note).toBe("Tolong dibungkus rapi");
    expect(order.expiresAt).not.toBeNull();

    // Pesanan yang sudah ada bukti tidak dibatalkan otomatis oleh maintenance.
    getDb().prepare("UPDATE orders SET expiresAt = ? WHERE id = ?").run(new Date(Date.now() - 60_000).toISOString(), order.id);
    runMaintenance(true);
    expect(getOrder(order.id).status).toBe("menunggu_verifikasi");
    expect(getProduct("prd_es_jeruk").stock).toBe(59);
  });

  it("pelanggan mengunggah bukti untuk pesanan transfer miliknya; pemilik lain ditolak", () => {
    // ord_seed_10 milik Siti berstatus menunggu_pembayaran.
    expectAppError(() => uploadOrderProof("usr_budi", "ord_seed_10", "/api/files/proofs/palsu.jpg"), "ORDER_NOT_FOUND");
    expectAppError(() => uploadOrderProof("usr_siti", "ord_seed_10", ""), "INVALID_PROOF");

    const result = uploadOrderProof("usr_siti", "ord_seed_10", "/api/files/proofs/bukti-siti.jpg");
    expect(result.ok).toBe(true);
    const order = getOrder("ord_seed_10");
    expect(order.status).toBe("menunggu_verifikasi");
    expect(order.paymentProofUrl).toBe("/api/files/proofs/bukti-siti.jpg");

    // Bukti dapat diganti selama belum final.
    uploadOrderProof("usr_siti", "ord_seed_10", "/api/files/proofs/bukti-siti-2.jpg");
    expect(getOrder("ord_seed_10").status).toBe("menunggu_verifikasi");
    expect(getOrder("ord_seed_10").paymentProofUrl).toBe("/api/files/proofs/bukti-siti-2.jpg");

    // Pesanan yang sudah dibayar saldo tidak membutuhkan bukti.
    expectAppError(() => uploadOrderProof("usr_budi", "ord_seed_08", "/api/files/proofs/x.jpg"), "NO_PROOF_NEEDED");

    // Setelah pesanan transfer dibatalkan (final), bukti tidak dapat diunggah lagi.
    const cancelled = transitionOrder(SITI_ACTOR, "ord_seed_10", "dibatalkan");
    expect(cancelled.order.status).toBe("dibatalkan");
    expectAppError(() => uploadOrderProof("usr_siti", "ord_seed_10", "/api/files/proofs/terlambat.jpg"), "ORDER_FINAL");
  });

  it("checkout tidak mengizinkan pelanggan memakai metode tidak dikenal atau produk yang sudah dihapus", () => {
    getDb().prepare("UPDATE products SET removedAt = ? WHERE id = ?").run(new Date().toISOString(), "prd_es_teh");
    expectAppError(
      () => checkout("usr_budi", { items: [{ productId: "prd_es_teh", qty: 1 }], paymentMethod: "transfer" }),
      "PRODUCT_UNAVAILABLE",
    );
  });
});
