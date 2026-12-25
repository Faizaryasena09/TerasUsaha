import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/lib/db/connection";
import {
  approveTopup,
  attachTopupProof,
  createTopup,
  getAdminPaymentInfo,
  getWalletHistory,
  rejectTopup,
} from "@/services/wallet.service";
import { purchaseMembership, listMembershipsForUser } from "@/services/membership.service";
import { runMaintenance } from "@/services/maintenance.service";
import { BUSINESS, getEffectivePlan, getPlanLimits } from "@/config/business";
import {
  ADMIN_ACTOR,
  closeTestDb,
  countRows,
  expectAppError,
  freshSeededDb,
  getMembership,
  getTopup,
  getUser,
  setBalance,
} from "./helpers";

beforeEach(() => {
  freshSeededDb();
});

afterAll(() => {
  closeTestDb();
});

const DAY = 86_400_000;

describe("top up saldo", () => {
  it("validasi nominal dan pembuatan top up dengan batas waktu 30 menit", () => {
    expectAppError(() => createTopup("usr_budi", 5_000), "INVALID_AMOUNT");
    expectAppError(() => createTopup("usr_budi", 10_001_000), "INVALID_AMOUNT");
    expectAppError(() => createTopup("usr_budi", Number.NaN), "INVALID_AMOUNT");

    const startedAt = Date.now();
    const topup = createTopup("usr_budi", 50_000, "  Top up untuk belanja  ");
    expect(topup).toMatchObject({
      userId: "usr_budi",
      amount: 50_000,
      proofUrl: null,
      status: "menunggu_pembayaran",
      note: "Top up untuk belanja",
      adminNote: null,
      reviewedAt: null,
    });
    const expiresIn = new Date(topup.expiresAt).getTime() - startedAt;
    expect(expiresIn).toBeGreaterThan((BUSINESS.topupExpiryMinutes - 1) * 60_000);
    expect(expiresIn).toBeLessThan((BUSINESS.topupExpiryMinutes + 1) * 60_000);

    // Batas bawah & atas diterima.
    expect(createTopup("usr_budi", BUSINESS.topupMinAmount).amount).toBe(10_000);
    expect(createTopup("usr_budi", BUSINESS.topupMaxAmount).amount).toBe(10_000_000);
  });

  it("melampirkan bukti transfer: validasi URL, kepemilikan, dan status", () => {
    const topup = createTopup("usr_budi", 50_000);
    expectAppError(() => attachTopupProof("usr_siti", topup.id, "/api/files/proofs/a.jpg"), "TOPUP_NOT_FOUND");
    expectAppError(() => attachTopupProof("usr_budi", topup.id, ""), "INVALID_PROOF");
    expectAppError(() => attachTopupProof("usr_budi", topup.id, "javascript:alert(1)"), "INVALID_PROOF");
    expectAppError(() => attachTopupProof("usr_budi", topup.id, "data:image/png;base64,AAAA"), "INVALID_PROOF");
    expect(getTopup(topup.id).status).toBe("menunggu_pembayaran");

    const updated = attachTopupProof("usr_budi", topup.id, "/api/files/proofs/topup-budi.jpg");
    expect(updated.status).toBe("menunggu_verifikasi");
    expect(updated.proofUrl).toBe("/api/files/proofs/topup-budi.jpg");

    // Setelah final tidak dapat diubah.
    approveTopup(ADMIN_ACTOR, topup.id);
    expectAppError(() => attachTopupProof("usr_budi", topup.id, "/api/files/proofs/ubah.jpg"), "TOPUP_FINAL");
  });

  it("approve idempotent: saldo hanya dikreditkan sekali meski disetujui berulang", () => {
    const topup = createTopup("usr_budi", 50_000);
    attachTopupProof("usr_budi", topup.id, "/api/files/proofs/topup-budi.jpg");
    const balanceBefore = getUser("usr_budi").balance;

    const approved = approveTopup(ADMIN_ACTOR, topup.id, "Dana masuk BCA ref 123");
    expect(approved.status).toBe("disetujui");
    expect(approved.reviewedBy).toBe("usr_admin");
    expect(approved.reviewedAt).not.toBeNull();
    expect(approved.adminNote).toBe("Dana masuk BCA ref 123");
    expect(getUser("usr_budi").balance).toBe(balanceBefore + 50_000);

    const walletCount = () =>
      countRows("SELECT COUNT(*) AS c FROM wallet_transactions WHERE referenceType = 'topup' AND referenceId = ?", topup.id);
    expect(walletCount()).toBe(1);
    const history = getWalletHistory("usr_budi", 5);
    expect(history[0]).toMatchObject({ type: "topup", amount: 50_000, balanceAfter: balanceBefore + 50_000, referenceId: topup.id });

    // Percobaan kedua & ketiga tidak menambah saldo atau baris ledger.
    expectAppError(() => approveTopup(ADMIN_ACTOR, topup.id), "TOPUP_ALREADY_APPROVED");
    expectAppError(() => approveTopup({ id: "usr_admin", name: "Admin Lain" }, topup.id), "TOPUP_ALREADY_APPROVED");
    expect(getUser("usr_budi").balance).toBe(balanceBefore + 50_000);
    expect(walletCount()).toBe(1);

    // Sudah disetujui tidak dapat ditolak.
    expectAppError(() => rejectTopup(ADMIN_ACTOR, topup.id, "Dana tidak masuk"), "TOPUP_ALREADY_APPROVED");
    expect(getTopup(topup.id).status).toBe("disetujui");
    expect(getUser("usr_budi").balance).toBe(balanceBefore + 50_000);

    expect(countRows("SELECT COUNT(*) AS c FROM audit_logs WHERE action = 'topup_disetujui' AND targetId = ?", topup.id)).toBe(1);
  });

  it("menyetujui top up tertunda milik mitra dari data seed (top_seed_rina_1)", () => {
    const before = getUser("usr_mitra_sayur").balance;
    const approved = approveTopup(ADMIN_ACTOR, "top_seed_rina_1");
    expect(approved.status).toBe("disetujui");
    expect(getUser("usr_mitra_sayur").balance).toBe(before + 100_000);
    expectAppError(() => approveTopup(ADMIN_ACTOR, "top_seed_rina_1"), "TOPUP_ALREADY_APPROVED");
    expect(getUser("usr_mitra_sayur").balance).toBe(before + 100_000);
    expectAppError(() => approveTopup(ADMIN_ACTOR, "top_tidak_ada"), "TOPUP_NOT_FOUND");
  });

  it("penolakan wajib beralasan, tidak menambah saldo, dan bersifat final", () => {
    const topup = createTopup("usr_budi", 75_000);
    const balanceBefore = getUser("usr_budi").balance;

    expectAppError(() => rejectTopup(ADMIN_ACTOR, topup.id, "  "), "NOTE_REQUIRED");
    expectAppError(() => rejectTopup(ADMIN_ACTOR, topup.id, "no"), "NOTE_REQUIRED");
    expect(getTopup(topup.id).status).toBe("menunggu_pembayaran");

    const rejected = rejectTopup(ADMIN_ACTOR, topup.id, "Dana tidak masuk ke rekening admin");
    expect(rejected.status).toBe("ditolak");
    expect(rejected.adminNote).toBe("Dana tidak masuk ke rekening admin");
    expect(rejected.reviewedAt).not.toBeNull();
    expect(getUser("usr_budi").balance).toBe(balanceBefore);
    expect(countRows("SELECT COUNT(*) AS c FROM wallet_transactions WHERE referenceId = ?", topup.id)).toBe(0);

    expectAppError(() => approveTopup(ADMIN_ACTOR, topup.id), "TOPUP_REJECTED");
    expectAppError(() => rejectTopup(ADMIN_ACTOR, topup.id, "Alasan lain lagi"), "TOPUP_ALREADY_REJECTED");
    expect(getUser("usr_budi").balance).toBe(balanceBefore);
    expect(getTopup(topup.id).status).toBe("ditolak");
  });

  it("top up lewat batas waktu menjadi kedaluwarsa, tetapi admin tetap dapat menyetujui bila dana masuk", () => {
    const balanceBefore = getUser("usr_budi").balance;

    const late = createTopup("usr_budi", 40_000);
    getDb().prepare("UPDATE topups SET expiresAt = ? WHERE id = ?").run(new Date(Date.now() - 60_000).toISOString(), late.id);
    runMaintenance(true);
    expect(getTopup(late.id).status).toBe("kedaluwarsa");
    expect(getUser("usr_budi").balance).toBe(balanceBefore);

    // Kedaluwarsa dapat disetujui terlambat -> saldo tetap dikreditkan satu kali.
    const approved = approveTopup(ADMIN_ACTOR, late.id, "Dana masuk terlambat");
    expect(approved.status).toBe("disetujui");
    expect(getUser("usr_budi").balance).toBe(balanceBefore + 40_000);
    expectAppError(() => approveTopup(ADMIN_ACTOR, late.id), "TOPUP_ALREADY_APPROVED");
    expect(getUser("usr_budi").balance).toBe(balanceBefore + 40_000);

    // Kedaluwarsa yang diberi bukti kembali menunggu verifikasi admin.
    const expiredWithProof = createTopup("usr_siti", 20_000);
    getDb().prepare("UPDATE topups SET expiresAt = ? WHERE id = ?").run(new Date(Date.now() - 60_000).toISOString(), expiredWithProof.id);
    runMaintenance(true);
    expect(getTopup(expiredWithProof.id).status).toBe("kedaluwarsa");
    const reattached = attachTopupProof("usr_siti", expiredWithProof.id, "/api/files/proofs/siti.jpg");
    expect(reattached.status).toBe("menunggu_verifikasi");
    expect(reattached.proofUrl).toBe("/api/files/proofs/siti.jpg");

    // Kedaluwarsa juga dapat ditolak.
    expect(rejectTopup(ADMIN_ACTOR, "top_seed_budi_3", "Tidak ada dana masuk").status).toBe("ditolak");
  });

  it("tujuan pembayaran admin dibaca dari akun admin utama", () => {
    const info = getAdminPaymentInfo();
    expect(info).toEqual({
      qrisUrl: "/images/qris-placeholder.svg",
      danaNumber: "0812-0000-0001",
      gopayNumber: "0812-0000-0001",
      bankAccount: "BCA 1234567890 a.n TerasUsaha",
    });
  });
});

describe("pembelian & perpanjangan langganan", () => {
  const SAYUR = "usr_mitra_sayur"; // Reguler di data seed
  const SARI = "usr_mitra_sari"; // Plus aktif (sisa 5 hari)

  it("menolak bila saldo tidak mencukupi dan tidak mengubah paket apa pun", () => {
    setBalance(SAYUR, 14_999);
    const walletBefore = countRows("SELECT COUNT(*) AS c FROM wallet_transactions");

    expectAppError(() => purchaseMembership(SAYUR, "plus"), "INSUFFICIENT_BALANCE");

    expect(getUser(SAYUR).balance).toBe(14_999);
    expect(getUser(SAYUR).isPlus).toBe(0);
    expect(getEffectivePlan(getUser(SAYUR), new Date())).toBe("reguler");
    expect(listMembershipsForUser(SAYUR)).toHaveLength(0);
    expect(countRows("SELECT COUNT(*) AS c FROM wallet_transactions")).toBe(walletBefore);
  });

  it("pembelian Plus Rp15.000 / 7 hari lalu perpanjangan menambah 7 hari dari masa aktif berjalan", () => {
    setBalance(SAYUR, 100_000);
    const first = purchaseMembership(SAYUR, "plus");
    expect(first.price).toBe(15_000);
    expect(first.membership).toMatchObject({ plan: "plus", price: 15_000, durationDays: 7, status: "aktif" });
    const firstStart = new Date(first.membership.startsAt).getTime();
    const firstEnd = new Date(first.membership.endsAt).getTime();
    expect(firstEnd - firstStart).toBe(7 * DAY);
    expect(Math.abs(firstStart - Date.now())).toBeLessThan(5000);

    let user = getUser(SAYUR);
    expect(user.isPlus).toBe(1);
    expect(user.plusExpiresAt).toBe(first.membership.endsAt);
    expect(user.isGo).toBe(0);
    expect(user.balance).toBe(85_000);
    expect(getPlanLimits(user, new Date()).plan).toBe("plus");
    expect(countRows("SELECT COUNT(*) AS c FROM wallet_transactions WHERE userId = ? AND type = 'langganan' AND referenceId = ?", SAYUR, first.membership.id)).toBe(1);

    // Perpanjangan: mulai dari tanggal kedaluwarsa berjalan, bukan dari sekarang.
    const renewal = purchaseMembership(SAYUR, "plus");
    expect(renewal.price).toBe(15_000);
    expect(renewal.membership.startsAt).toBe(first.membership.endsAt);
    expect(new Date(renewal.membership.endsAt).getTime() - firstEnd).toBe(7 * DAY);
    user = getUser(SAYUR);
    expect(user.plusExpiresAt).toBe(renewal.membership.endsAt);
    expect(user.balance).toBe(70_000);
  });

  it("upgrade Plus -> Go dikenakan Rp35.000, mengakhiri Plus, dan memulai Go 30 hari dari sekarang", () => {
    setBalance(SARI, 100_000);
    const sariBefore = getUser(SARI);
    const oldPlusExpiry = new Date(sariBefore.plusExpiresAt as string).getTime();

    const upgrade = purchaseMembership(SARI, "go");
    expect(upgrade.price).toBe(35_000);
    expect(upgrade.membership).toMatchObject({ plan: "go", price: 35_000, durationDays: 30, status: "aktif" });
    const start = new Date(upgrade.membership.startsAt).getTime();
    const end = new Date(upgrade.membership.endsAt).getTime();
    expect(end - start).toBe(30 * DAY);
    expect(Math.abs(start - Date.now())).toBeLessThan(5000);

    const user = getUser(SARI);
    expect(user.isGo).toBe(1);
    expect(user.goExpiresAt).toBe(upgrade.membership.endsAt);
    expect(user.isPlus).toBe(0);
    expect(user.plusExpiresAt).toBeNull();
    expect(user.balance).toBe(65_000);
    expect(getPlanLimits(user, new Date())).toMatchObject({ plan: "go", adminFeePerPortion: 100, bannerSlots: 2, aiDailyLimit: 20 });
    // Masa aktif Go baru tidak menumpuk sisa masa Plus.
    expect(end).toBeLessThan(oldPlusExpiry + 30 * DAY);
    expect(end).toBeGreaterThan(oldPlusExpiry);
    // Tidak ada lagi membership Plus berstatus aktif milik Sari.
    const activePlus = listMembershipsForUser(SARI).filter((m) => m.plan === "plus" && m.status === "aktif");
    expect(activePlus).toHaveLength(0);
    const history = getDb()
      .prepare("SELECT note, amount FROM wallet_transactions WHERE userId = ? AND type = 'langganan' ORDER BY rowid DESC LIMIT 1")
      .get(SARI) as unknown as { note: string; amount: number };
    expect(history.amount).toBe(-35_000);
    expect(history.note).toContain("harga upgrade dari Plus");
  });

  it("mitra dengan Go aktif tidak dapat membeli Plus (GO_STILL_ACTIVE)", () => {
    setBalance(SAYUR, 100_000);
    const go = purchaseMembership(SAYUR, "go");
    expect(go.price).toBe(50_000);
    const balanceAfterGo = getUser(SAYUR).balance;
    expect(balanceAfterGo).toBe(50_000);
    const membershipsAfterGo = listMembershipsForUser(SAYUR).length;

    const error = expectAppError(() => purchaseMembership(SAYUR, "plus"), "GO_STILL_ACTIVE");
    expect(error.message).toContain("Go");
    expect(getUser(SAYUR).isGo).toBe(1);
    expect(getUser(SAYUR).isPlus).toBe(0);
    expect(getUser(SAYUR).balance).toBe(balanceAfterGo);
    expect(listMembershipsForUser(SAYUR)).toHaveLength(membershipsAfterGo);
  });

  it("Go dari Reguler Rp50.000 / 30 hari, dan perpanjangan Go menambah 30 hari dari masa aktif berjalan", () => {
    setBalance(SAYUR, 200_000);
    const first = purchaseMembership(SAYUR, "go");
    expect(first.price).toBe(50_000);
    expect(first.membership.durationDays).toBe(30);
    const firstEnd = new Date(first.membership.endsAt).getTime();
    expect(firstEnd - new Date(first.membership.startsAt).getTime()).toBe(30 * DAY);
    expect(getUser(SAYUR).balance).toBe(150_000);

    const renewal = purchaseMembership(SAYUR, "go");
    expect(renewal.price).toBe(50_000);
    expect(renewal.membership.startsAt).toBe(first.membership.endsAt);
    expect(new Date(renewal.membership.endsAt).getTime() - firstEnd).toBe(30 * DAY);
    expect(getUser(SAYUR).goExpiresAt).toBe(renewal.membership.endsAt);
    expect(getUser(SAYUR).balance).toBe(100_000);
    expect(getUser(SAYUR).isPlus).toBe(0);
  });

  it("Plus kembali dapat dibeli setelah masa Go berakhir", () => {
    const db = getDb();
    db.prepare("UPDATE users SET isGo = 1, goExpiresAt = ? WHERE id = ?").run(new Date(Date.now() - DAY).toISOString(), SAYUR);
    setBalance(SAYUR, 20_000);

    const result = purchaseMembership(SAYUR, "plus");
    expect(result.price).toBe(15_000);
    const user = getUser(SAYUR);
    expect(user.isPlus).toBe(1);
    expect(user.isGo).toBe(0);
    expect(user.balance).toBe(5_000);
    expect(new Date(user.plusExpiresAt as string).getTime() - Date.now()).toBeGreaterThan(6.9 * DAY);
    expect(new Date(user.plusExpiresAt as string).getTime() - Date.now()).toBeLessThan(7.1 * DAY);
  });

  it("hanya akun mitra yang dapat membeli langganan", () => {
    setBalance("usr_budi", 100_000);
    expectAppError(() => purchaseMembership("usr_budi", "plus"), "FORBIDDEN");
    expectAppError(() => purchaseMembership(SAYUR, "gold" as unknown as "plus"), "INVALID_PLAN");
    expect(countRows("SELECT COUNT(*) AS c FROM memberships WHERE userId = ?", "usr_budi")).toBe(0);
  });

  it("membership yang dibeli tercatat lengkap dan dapat dibaca kembali", () => {
    setBalance(SAYUR, 50_000);
    const { membership } = purchaseMembership(SAYUR, "plus");
    const stored = getMembership(membership.id);
    expect(stored).toEqual(membership);
    expect(stored).toMatchObject({ userId: SAYUR, plan: "plus", price: 15_000, durationDays: 7, status: "aktif" });
    expect(stored.createdAt).toBeTruthy();
  });
});
