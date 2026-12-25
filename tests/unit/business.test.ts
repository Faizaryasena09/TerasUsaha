import { describe, expect, it } from "vitest";
import {
  BUSINESS,
  getEffectivePlan,
  getMembershipPeriod,
  getMembershipPrice,
  getPlanLimits,
  maxRedeemBlocks,
  type PlanHolder,
} from "@/config/business";
import {
  allocateDiscount,
  allocateRedeemBlocks,
  computeCheckoutTotals,
  groupLinesByStore,
  type PricedLine,
} from "@/lib/business/pricing";
import { canTransition, isTerminalStatus, nextStatusesFor } from "@/lib/business/order-status";
import type { OrderStatus } from "@/constants/status";

const NOW = new Date("2026-12-25T03:00:00.000Z");
const DAY = 86_400_000;
const at = (offsetDays: number) => new Date(NOW.getTime() + offsetDays * DAY).toISOString();

describe("getEffectivePlan", () => {
  it("mengembalikan reguler bila tidak ada flag langganan", () => {
    expect(getEffectivePlan({}, NOW)).toBe("reguler");
    expect(getEffectivePlan({ isPlus: 0, isGo: 0 }, NOW)).toBe("reguler");
  });

  it("mengenali Plus aktif dan mengabaikan yang sudah kedaluwarsa", () => {
    expect(getEffectivePlan({ isPlus: 1, plusExpiresAt: at(1) }, NOW)).toBe("plus");
    expect(getEffectivePlan({ isPlus: 1, plusExpiresAt: at(-1) }, NOW)).toBe("reguler");
    expect(getEffectivePlan({ isPlus: true, plusExpiresAt: at(0.01) }, NOW)).toBe("plus");
  });

  it("mengenali Go aktif dan mengabaikan yang sudah kedaluwarsa", () => {
    expect(getEffectivePlan({ isGo: 1, goExpiresAt: at(10) }, NOW)).toBe("go");
    expect(getEffectivePlan({ isGo: 1, goExpiresAt: at(-1) }, NOW)).toBe("reguler");
  });

  it("Go lebih tinggi prioritasnya daripada Plus saat keduanya aktif", () => {
    expect(getEffectivePlan({ isGo: 1, goExpiresAt: at(10), isPlus: 1, plusExpiresAt: at(3) }, NOW)).toBe("go");
  });

  it("turun ke Plus bila Go kedaluwarsa tetapi Plus masih aktif", () => {
    expect(getEffectivePlan({ isGo: 1, goExpiresAt: at(-2), isPlus: 1, plusExpiresAt: at(3) }, NOW)).toBe("plus");
  });

  it("flag tanpa tanggal kedaluwarsa dianggap aktif (data lama)", () => {
    expect(getEffectivePlan({ isGo: 1 }, NOW)).toBe("go");
    expect(getEffectivePlan({ isPlus: 1, plusExpiresAt: null }, NOW)).toBe("plus");
  });

  it("tepat pada detik kedaluwarsa dianggap tidak aktif", () => {
    expect(getEffectivePlan({ isPlus: 1, plusExpiresAt: NOW.toISOString() }, NOW)).toBe("reguler");
  });
});

describe("getPlanLimits", () => {
  it("Reguler: biaya admin Rp1.000, tanpa slot banner, AI 2/hari", () => {
    const limits = getPlanLimits({}, NOW);
    expect(limits.plan).toBe("reguler");
    expect(limits.adminFeePerPortion).toBe(1000);
    expect(limits.baseBannerSlots).toBe(0);
    expect(limits.bannerSlots).toBe(0);
    expect(limits.aiDailyLimit).toBe(2);
    expect(limits.canHighlight).toBe(false);
    expect(limits.canHaveStorePage).toBe(false);
  });

  it("Reguler tidak mendapat slot meskipun punya bonus slot tersisa", () => {
    const limits = getPlanLimits({ bonusBannerSlots: 3, bonusPlusGoSlots: 2 }, NOW);
    expect(limits.plan).toBe("reguler");
    expect(limits.bannerSlots).toBe(0);
    expect(limits.bonusBannerSlots).toBe(3);
    expect(limits.canHighlight).toBe(false);
  });

  it("Plus: biaya admin Rp500, 1 slot, AI 10/hari", () => {
    const limits = getPlanLimits({ isPlus: 1, plusExpiresAt: at(3) }, NOW);
    expect(limits.plan).toBe("plus");
    expect(limits.adminFeePerPortion).toBe(500);
    expect(limits.baseBannerSlots).toBe(1);
    expect(limits.bannerSlots).toBe(1);
    expect(limits.aiDailyLimit).toBe(10);
    expect(limits.canHighlight).toBe(true);
    expect(limits.canHaveStorePage).toBe(true);
  });

  it("Go: biaya admin Rp100, 2 slot, AI 20/hari", () => {
    const limits = getPlanLimits({ isGo: 1, goExpiresAt: at(20) }, NOW);
    expect(limits.plan).toBe("go");
    expect(limits.adminFeePerPortion).toBe(100);
    expect(limits.baseBannerSlots).toBe(2);
    expect(limits.bannerSlots).toBe(2);
    expect(limits.aiDailyLimit).toBe(20);
    expect(limits.canHighlight).toBe(true);
    expect(limits.canHaveStorePage).toBe(true);
  });

  it("slot bonus ditambahkan ke slot paket dan nilai negatif/pecahan dinormalkan", () => {
    const limits = getPlanLimits(
      { isGo: 1, goExpiresAt: at(20), bonusBannerSlots: 1, bonusPlusGoSlots: 2 },
      NOW,
    );
    expect(limits.bannerSlots).toBe(5);
    expect(limits.bonusBannerSlots).toBe(1);
    expect(limits.bonusPlusGoSlots).toBe(2);

    const normalized = getPlanLimits(
      { isPlus: 1, plusExpiresAt: at(2), bonusBannerSlots: -4, bonusPlusGoSlots: 1.9 },
      NOW,
    );
    expect(normalized.bonusBannerSlots).toBe(0);
    expect(normalized.bonusPlusGoSlots).toBe(1);
    expect(normalized.bannerSlots).toBe(2);
  });
});

describe("getMembershipPrice", () => {
  const plusActive: PlanHolder = { isPlus: 1, plusExpiresAt: at(3) };
  const goActive: PlanHolder = { isGo: 1, goExpiresAt: at(20) };

  it("Plus selalu Rp15.000, baik pembelian baru maupun perpanjangan", () => {
    expect(getMembershipPrice("plus", {}, NOW)).toBe(15000);
    expect(getMembershipPrice("plus", plusActive, NOW)).toBe(15000);
  });

  it("Go Rp50.000 dari Reguler maupun perpanjangan Go", () => {
    expect(getMembershipPrice("go", {}, NOW)).toBe(50000);
    expect(getMembershipPrice("go", goActive, NOW)).toBe(50000);
  });

  it("Go hanya Rp35.000 saat mitra sedang aktif Plus (upgrade)", () => {
    expect(getMembershipPrice("go", plusActive, NOW)).toBe(35000);
    expect(getMembershipPrice("go", { isPlus: 1, plusExpiresAt: at(-1) }, NOW)).toBe(50000);
  });

  it("angka di konfigurasi bisnis konsisten dengan aturan teraudit", () => {
    expect(BUSINESS.plans.plus.price).toBe(15000);
    expect(BUSINESS.plans.plus.durationDays).toBe(7);
    expect(BUSINESS.plans.go.price).toBe(50000);
    expect(BUSINESS.plans.go.upgradeFromPlusPrice).toBe(35000);
    expect(BUSINESS.plans.go.durationDays).toBe(30);
  });
});

describe("getMembershipPeriod", () => {
  it("Plus baru dari Reguler mulai sekarang selama 7 hari", () => {
    const period = getMembershipPeriod("plus", {}, NOW);
    expect(period.startsAt).toBe(NOW.toISOString());
    expect(period.endsAt).toBe(at(7));
  });

  it("perpanjangan Plus menambah 7 hari dari masa aktif berjalan", () => {
    const period = getMembershipPeriod("plus", { isPlus: 1, plusExpiresAt: at(3) }, NOW);
    expect(period.startsAt).toBe(at(3));
    expect(period.endsAt).toBe(at(10));
  });

  it("perpanjangan Plus setelah kedaluwarsa dihitung mulai sekarang", () => {
    const period = getMembershipPeriod("plus", { isPlus: 1, plusExpiresAt: at(-2) }, NOW);
    expect(period.startsAt).toBe(NOW.toISOString());
    expect(period.endsAt).toBe(at(7));
  });

  it("Go baru dari Reguler mulai sekarang selama 30 hari", () => {
    const period = getMembershipPeriod("go", {}, NOW);
    expect(period.startsAt).toBe(NOW.toISOString());
    expect(period.endsAt).toBe(at(30));
  });

  it("upgrade Plus ke Go mulai sekarang (tidak menumpuk sisa masa Plus)", () => {
    const period = getMembershipPeriod("go", { isPlus: 1, plusExpiresAt: at(5) }, NOW);
    expect(period.startsAt).toBe(NOW.toISOString());
    expect(period.endsAt).toBe(at(30));
  });

  it("perpanjangan Go menambah 30 hari dari masa aktif berjalan", () => {
    const period = getMembershipPeriod("go", { isGo: 1, goExpiresAt: at(20) }, NOW);
    expect(period.startsAt).toBe(at(20));
    expect(period.endsAt).toBe(at(50));
  });
});

describe("maxRedeemBlocks", () => {
  it("dibatasi oleh poin pengguna (300 poin per blok)", () => {
    expect(maxRedeemBlocks(0, 50000)).toBe(0);
    expect(maxRedeemBlocks(299, 50000)).toBe(0);
    expect(maxRedeemBlocks(300, 50000)).toBe(1);
    expect(maxRedeemBlocks(899, 50000)).toBe(2);
    expect(maxRedeemBlocks(900, 50000)).toBe(3);
  });

  it("dibatasi oleh subtotal (Rp1.000 per blok)", () => {
    expect(maxRedeemBlocks(3000, 999)).toBe(0);
    expect(maxRedeemBlocks(3000, 1000)).toBe(1);
    expect(maxRedeemBlocks(3000, 2500)).toBe(2);
  });

  it("nilai tidak valid menghasilkan 0 blok", () => {
    expect(maxRedeemBlocks(500, 0)).toBe(0);
    expect(maxRedeemBlocks(500, -1000)).toBe(0);
    expect(maxRedeemBlocks(Number.NaN, 10000)).toBe(0);
    expect(maxRedeemBlocks(500, Number.POSITIVE_INFINITY)).toBe(0);
  });
});

describe("computeCheckoutTotals", () => {
  const lines = [
    { price: 15000, qty: 2 },
    { price: 18000, qty: 1 },
  ];

  it("membatasi redeem sesuai poin yang dimiliki (425 poin -> 1 blok)", () => {
    const totals = computeCheckoutTotals(lines, 5, 425);
    expect(totals).toEqual({
      subtotal: 48000,
      discount: 1000,
      total: 47000,
      pointsUsed: 300,
      usedBlocks: 1,
      maxBlocks: 1,
    });
  });

  it("permintaan 0 atau negatif berarti tanpa diskon", () => {
    const zero = computeCheckoutTotals(lines, 0, 1000);
    expect(zero.discount).toBe(0);
    expect(zero.pointsUsed).toBe(0);
    expect(zero.total).toBe(48000);
    const negative = computeCheckoutTotals(lines, -4, 1000);
    expect(negative.usedBlocks).toBe(0);
    expect(negative.total).toBe(48000);
  });

  it("pengguna tanpa poin tidak mendapat diskon", () => {
    const totals = computeCheckoutTotals(lines, 2, 0);
    expect(totals.discount).toBe(0);
    expect(totals.total).toBe(48000);
  });

  it("total tidak pernah negatif dan poin tidak pernah negatif", () => {
    const totals = computeCheckoutTotals([{ price: 1000, qty: 1 }], 1, 300);
    expect(totals.discount).toBe(1000);
    expect(totals.total).toBe(0);
    expect(totals.pointsUsed).toBe(300);

    const huge = computeCheckoutTotals(lines, 100, 100000);
    expect(huge.usedBlocks).toBe(48);
    expect(huge.discount).toBe(48000);
    expect(huge.total).toBe(0);
    expect(huge.pointsUsed).toBe(48 * 300);
  });

  it("input tidak valid (NaN) tidak merusak perhitungan", () => {
    const totals = computeCheckoutTotals(lines, Number.NaN, 425);
    expect(totals.usedBlocks).toBe(0);
    expect(totals.total).toBe(48000);
  });
});

describe("allocateDiscount", () => {
  const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

  it("membagi diskon proporsional terhadap subtotal tiap toko", () => {
    expect(allocateDiscount([30000, 18000], 1000)).toEqual([625, 375]);
  });

  it("sisa pembulatan rupiah dibagikan dari toko terakhir", () => {
    expect(allocateDiscount([10000, 10000, 10000], 1000)).toEqual([333, 333, 334]);
    expect(sum(allocateDiscount([10000, 10000, 10000], 1000))).toBe(1000);
  });

  it("tidak ada toko yang mendapat diskon melebihi subtotalnya dan total selalu sama", () => {
    const cases: [number[], number][] = [
      [[30000, 18000], 1000],
      [[5000, 5000, 5000], 2000],
      [[999, 1001], 1000],
      [[10000, 20000, 30000], 7000],
      [[5000, 0, 5000], 1000],
      [[12345, 6789, 10101], 4321],
    ];
    for (const [subtotals, discount] of cases) {
      const result = allocateDiscount(subtotals, discount);
      expect(sum(result)).toBe(discount);
      result.forEach((value, i) => {
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(subtotals[i]);
      });
    }
  });

  it("diskon nol/negatif menghasilkan nol semua", () => {
    expect(allocateDiscount([10000, 20000], 0)).toEqual([0, 0]);
    expect(allocateDiscount([10000, 20000], -500)).toEqual([0, 0]);
  });

  it("diskon melebihi total dibatasi sebesar total", () => {
    const result = allocateDiscount([5000, 5000], 20000);
    expect(result).toEqual([5000, 5000]);
    expect(sum(result)).toBe(10000);
  });

  it("subtotal kosong atau nol aman", () => {
    expect(allocateDiscount([], 1000)).toEqual([]);
    expect(allocateDiscount([0, 0], 1000)).toEqual([0, 0]);
  });
});

describe("allocateRedeemBlocks", () => {
  const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

  it("blok tunggal diberikan ke toko dengan porsi terbesar", () => {
    expect(allocateRedeemBlocks([30000, 18000], 1)).toEqual([1, 0]);
  });

  it("metode sisa terbesar membagikan blok sisa", () => {
    expect(allocateRedeemBlocks([10000, 10000, 10000], 1)).toEqual([1, 0, 0]);
    expect(allocateRedeemBlocks([10000, 10000, 10000], 2)).toEqual([1, 1, 0]);
    expect(allocateRedeemBlocks([10000, 20000, 30000], 3)).toEqual([1, 1, 1]);
    expect(allocateRedeemBlocks([10000, 20000, 30000], 2)).toEqual([0, 1, 1]);
  });

  it("jumlah blok yang dialokasikan selalu sama dengan permintaan", () => {
    for (const subtotals of [
      [10000, 10000, 10000],
      [15000, 25000],
      [7777, 8888, 9999, 11111],
    ]) {
      for (let blocks = 1; blocks <= 10; blocks += 1) {
        expect(sum(allocateRedeemBlocks(subtotals, blocks))).toBe(blocks);
      }
    }
  });

  it("nol blok atau total nol menghasilkan nol", () => {
    expect(allocateRedeemBlocks([10000], 0)).toEqual([0]);
    expect(allocateRedeemBlocks([0, 0], 3)).toEqual([0, 0]);
    expect(allocateRedeemBlocks([], 3)).toEqual([]);
  });
});

describe("groupLinesByStore", () => {
  const line = (overrides: Partial<PricedLine>): PricedLine => ({
    productId: "p",
    name: "Produk",
    price: 10000,
    qty: 1,
    mitraId: "m1",
    storeName: "Toko Satu",
    ...overrides,
  });

  it("mengelompokkan baris per mitra dan menjumlahkan subtotal", () => {
    const groups = groupLinesByStore([
      line({ productId: "a", price: 15000, qty: 2 }),
      line({ productId: "b", mitraId: "m2", storeName: "Toko Dua", price: 18000, qty: 1 }),
      line({ productId: "c", price: 5000, qty: 3 }),
    ]);
    expect(groups).toHaveLength(2);
    expect(groups[0].mitraId).toBe("m1");
    expect(groups[0].items.map((i) => i.productId)).toEqual(["a", "c"]);
    expect(groups[0].subtotal).toBe(45000);
    expect(groups[1].mitraId).toBe("m2");
    expect(groups[1].subtotal).toBe(18000);
  });

  it("daftar kosong menghasilkan grup kosong", () => {
    expect(groupLinesByStore([])).toEqual([]);
  });
});

describe("matriks transisi pesanan", () => {
  it("pelanggan hanya dapat membatalkan pesanan yang belum terverifikasi", () => {
    expect(canTransition("menunggu_pembayaran", "dibatalkan", "customer")).toBe(true);
    expect(canTransition("menunggu_verifikasi", "dibatalkan", "customer")).toBe(true);
    expect(canTransition("diproses", "dibatalkan", "customer")).toBe(false);
    expect(canTransition("siap", "dibatalkan", "customer")).toBe(false);
    expect(canTransition("siap", "selesai", "customer")).toBe(false);
    expect(canTransition("menunggu_pembayaran", "diproses", "customer")).toBe(false);
  });

  it("mitra memverifikasi, memproses, menandai siap, dan menyelesaikan", () => {
    expect(canTransition("menunggu_verifikasi", "diproses", "mitra")).toBe(true);
    expect(canTransition("menunggu_verifikasi", "ditolak", "mitra")).toBe(true);
    expect(canTransition("menunggu_verifikasi", "dibatalkan", "mitra")).toBe(false);
    expect(canTransition("diproses", "siap", "mitra")).toBe(true);
    expect(canTransition("diproses", "ditolak", "mitra")).toBe(true);
    expect(canTransition("diproses", "selesai", "mitra")).toBe(false);
    expect(canTransition("siap", "selesai", "mitra")).toBe(true);
    expect(canTransition("siap", "ditolak", "mitra")).toBe(false);
    expect(canTransition("menunggu_pembayaran", "diproses", "mitra")).toBe(false);
  });

  it("admin dapat melakukan semua langkah mitra ditambah pembatalan", () => {
    expect(canTransition("menunggu_pembayaran", "dibatalkan", "admin")).toBe(true);
    expect(canTransition("menunggu_pembayaran", "diproses", "admin")).toBe(false);
    expect(canTransition("menunggu_verifikasi", "diproses", "admin")).toBe(true);
    expect(canTransition("menunggu_verifikasi", "ditolak", "admin")).toBe(true);
    expect(canTransition("menunggu_verifikasi", "dibatalkan", "admin")).toBe(true);
    expect(canTransition("diproses", "siap", "admin")).toBe(true);
    expect(canTransition("diproses", "ditolak", "admin")).toBe(true);
    expect(canTransition("diproses", "dibatalkan", "admin")).toBe(true);
    expect(canTransition("siap", "selesai", "admin")).toBe(true);
    expect(canTransition("siap", "dibatalkan", "admin")).toBe(true);
    expect(canTransition("siap", "ditolak", "admin")).toBe(false);
  });

  it("status final tidak memiliki transisi lanjutan untuk peran mana pun", () => {
    const terminal: OrderStatus[] = ["selesai", "dibatalkan", "ditolak"];
    for (const status of terminal) {
      expect(isTerminalStatus(status)).toBe(true);
      expect(nextStatusesFor(status, "customer")).toEqual([]);
      expect(nextStatusesFor(status, "mitra")).toEqual([]);
      expect(nextStatusesFor(status, "admin")).toEqual([]);
    }
  });

  it("status non-final dikenali dengan benar", () => {
    const active: OrderStatus[] = ["menunggu_pembayaran", "menunggu_verifikasi", "diproses", "siap"];
    for (const status of active) expect(isTerminalStatus(status)).toBe(false);
  });

  it("nextStatusesFor mengembalikan daftar yang diharapkan", () => {
    expect(nextStatusesFor("menunggu_pembayaran", "admin")).toEqual(["dibatalkan"]);
    expect(nextStatusesFor("menunggu_verifikasi", "mitra")).toEqual(["diproses", "ditolak"]);
    expect(nextStatusesFor("siap", "mitra")).toEqual(["selesai"]);
    expect(nextStatusesFor("siap", "admin")).toEqual(["selesai", "dibatalkan"]);
  });
});
