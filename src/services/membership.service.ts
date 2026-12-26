import { getDb, transaction } from "@/lib/db/connection";
import { AppError } from "@/lib/errors";
import {
  BUSINESS,
  POINT_RULES,
  getEffectivePlan,
  getMembershipPeriod,
  getMembershipPrice,
  getPlanLimits,
} from "@/config/business";
import { addPoints, addWallet, getAll, getOne, writeAudit } from "./ledger.service";
import { newId } from "@/lib/utils";
import type { Membership, MembershipWithUser, Product, User } from "@/types/models";

/** Membeli / memperpanjang / meng-upgrade langganan Plus atau Go menggunakan saldo. */
export function purchaseMembership(
  userId: string,
  plan: "plus" | "go",
): { membership: Membership; price: number; message: string } {
  if (plan !== "plus" && plan !== "go") throw new AppError("INVALID_PLAN", "Paket langganan tidak dikenal.");
  return transaction((db) => {
    const user = getOne<User>(db, "SELECT * FROM users WHERE id = ?", userId);
    if (!user || user.role !== "mitra") throw new AppError("FORBIDDEN", "Langganan hanya untuk akun mitra.", 403);
    const now = new Date();
    const activePlan = getEffectivePlan(user, now);
    if (plan === "plus" && activePlan === "go") {
      throw new AppError("GO_STILL_ACTIVE", "Paket TerasGo Anda masih aktif. Perpanjang Go atau tunggu hingga masa aktifnya berakhir.");
    }

    const price = getMembershipPrice(plan, user, now);
    const period = getMembershipPeriod(plan, user, now);
    const def = BUSINESS.plans[plan] as (typeof BUSINESS.plans)["plus"] | (typeof BUSINESS.plans)["go"] & { upgradeFromPlusPrice?: number };
    const upgradePrice = plan === "go" ? BUSINESS.plans.go.upgradeFromPlusPrice : undefined;
    const nowIso = now.toISOString();
    const membershipId = newId("mem");

    // Debit saldo lebih dulu; addWallet melempar error bila saldo kurang (rollback).
    addWallet(db, {
      userId,
      type: "langganan",
      amount: -price,
      referenceType: "membership",
      referenceId: membershipId,
      note: `Langganan ${def.name} (${def.durationDays} hari)${plan === "go" && price === upgradePrice ? " - harga upgrade dari Plus" : ""}`,
      createdAt: nowIso,
    });

    db.prepare(
      `INSERT INTO memberships (id, userId, plan, price, durationDays, startsAt, endsAt, status, createdAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'aktif', ?)`,
    ).run(membershipId, userId, plan, price, def.durationDays, period.startsAt, period.endsAt, nowIso);

    if (plan === "plus") {
      // Paket TerasGo dipastikan tidak sedang aktif (ditolak di atas), jadi sisa flag Go yang kedaluwarsa dibersihkan.
      db.prepare(
        "UPDATE users SET isPlus = 1, plusExpiresAt = ?, isGo = 0, goExpiresAt = NULL, updatedAt = ? WHERE id = ?",
      ).run(period.endsAt, nowIso, userId);
    } else {
      // Upgrade TerasPlus -> Go: paket TerasPlus lama diakhiri, masa aktif Go mulai sekarang.
      if (activePlan === "plus") {
        db.prepare(
          "UPDATE memberships SET status = 'dibatalkan' WHERE userId = ? AND plan = 'plus' AND status = 'aktif'",
        ).run(userId);
      }
      db.prepare(
        "UPDATE users SET isGo = 1, goExpiresAt = ?, isPlus = 0, plusExpiresAt = NULL, updatedAt = ? WHERE id = ?",
      ).run(period.endsAt, nowIso, userId);
    }

    writeAudit(db, {
      actorId: userId,
      actorName: user.name,
      action: "langganan_dibeli",
      targetType: "membership",
      targetId: membershipId,
      detail: `${def.name} Rp${price.toLocaleString("id-ID")} hingga ${period.endsAt}`,
      createdAt: nowIso,
    });

    const membership = getOne<Membership>(db, "SELECT * FROM memberships WHERE id = ?", membershipId)!;
    return {
      membership,
      price,
      message: `${def.name} aktif hingga ${new Date(period.endsAt).toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" })}.`,
    };
  });
}

export function listMembershipsForUser(userId: string): Membership[] {
  return getAll<Membership>(getDb(), "SELECT * FROM memberships WHERE userId = ? ORDER BY createdAt DESC", userId);
}

export function listAllMemberships(limit = 200): MembershipWithUser[] {
  return getAll<MembershipWithUser>(
    getDb(),
    `SELECT m.*, u.name AS userName, u.email AS userEmail, u.storeName AS storeName
     FROM memberships m JOIN users u ON u.id = m.userId ORDER BY m.createdAt DESC LIMIT ?`,
    limit,
  );
}

/**
 * Menukar poin untuk slot tambahan.
 * - "banner": 250 poin -> +1 slot banner (hanya paket TerasPlus/TerasGo aktif).
 * - "plusgo": 200 poin -> +1 slot produk unggulan tambahan (hanya paket TerasPlus/TerasGo aktif).
 */
export function redeemSlot(
  userId: string,
  kind: "banner" | "plusgo",
): { message: string; cost: number; totalSlots: number } {
  return transaction((db) => {
    const user = getOne<User>(db, "SELECT * FROM users WHERE id = ?", userId);
    if (!user || user.role !== "mitra") throw new AppError("FORBIDDEN", "Hanya mitra yang dapat menukar slot.", 403);
    const limits = getPlanLimits(user);
    if (!limits.canHighlight) {
      throw new AppError("PLAN_REQUIRED", "Slot tambahan hanya tersedia untuk mitra dengan langganan Plus atau Go aktif.");
    }
    const cost = kind === "banner" ? POINT_RULES.bannerSlotCost : POINT_RULES.extraPlusGoSlotCost;
    if (user.points < cost) throw new AppError("INSUFFICIENT_POINTS", `Poin tidak cukup. Dibutuhkan ${cost} poin.`);
    const nowIso = new Date().toISOString();
    const column = kind === "banner" ? "bonusBannerSlots" : "bonusPlusGoSlots";
    addPoints(db, {
      userId,
      type: "redeem_slot",
      amount: -cost,
      referenceType: "slot",
      referenceId: kind,
      note: kind === "banner" ? "Tukar poin: 1 slot banner tambahan" : "Tukar poin: 1 slot produk unggulan tambahan",
      createdAt: nowIso,
    });
    db.prepare(`UPDATE users SET ${column} = ${column} + 1, updatedAt = ? WHERE id = ?`).run(nowIso, userId);
    const fresh = getOne<User>(db, "SELECT * FROM users WHERE id = ?", userId)!;
    return {
      message:
        kind === "banner"
          ? `Slot banner tambahan aktif. Total slot banner Anda: ${getPlanLimits(fresh).bannerSlots}.`
          : `Slot produk unggulan tambahan aktif. Total slot Anda: ${getPlanLimits(fresh).bannerSlots}.`,
      cost,
      totalSlots: getPlanLimits(fresh).bannerSlots,
    };
  });
}

/** Mengaktifkan / menonaktifkan promosi (highlight) sebuah produk sesuai kuota slot paket. */
export function toggleProductHighlight(userId: string, productId: string, highlight: boolean): Product {
  return transaction((db) => {
    const user = getOne<User>(db, "SELECT * FROM users WHERE id = ?", userId);
    if (!user || user.role !== "mitra") throw new AppError("FORBIDDEN", "Akses ditolak.", 403);
    const product = getOne<Product>(db, "SELECT * FROM products WHERE id = ? AND mitraId = ?", productId, userId);
    if (!product || product.removedAt) throw new AppError("PRODUCT_NOT_FOUND", "Produk tidak ditemukan.", 404);

    const limits = getPlanLimits(user);
    const nowIso = new Date().toISOString();
    if (highlight) {
      if (!limits.canHighlight) {
        throw new AppError("PLAN_REQUIRED", "Promosi produk di banner utama hanya untuk mitra TerasPlus/TerasGo aktif.");
      }
      if (product.status === "Nonaktif") throw new AppError("PRODUCT_INACTIVE", "Produk nonaktif tidak dapat dipromosikan.");
      if (!product.isHighlighted) {
        const active = getOne<{ c: number }>(
          db,
          "SELECT COUNT(*) AS c FROM products WHERE mitraId = ? AND isHighlighted = 1 AND removedAt IS NULL AND id != ?",
          userId,
          productId,
        );
        if ((active?.c ?? 0) >= limits.bannerSlots) {
          throw new AppError(
            "SLOT_FULL",
            `Semua slot promosi terpakai (${limits.bannerSlots} slot). Nonaktifkan promosi lain atau tukar poin untuk slot tambahan.`,
          );
        }
      }
      const endOfPlan =
        limits.plan === "go"
          ? user.goExpiresAt
          : limits.plan === "plus"
            ? user.plusExpiresAt
            : null;
      db.prepare(
        "UPDATE products SET isHighlighted = 1, promotionExpiresAt = ?, updatedAt = ? WHERE id = ?",
      ).run(endOfPlan, nowIso, productId);
    } else {
      db.prepare(
        "UPDATE products SET isHighlighted = 0, promotionExpiresAt = NULL, updatedAt = ? WHERE id = ?",
      ).run(nowIso, productId);
    }
    return getOne<Product>(db, "SELECT * FROM products WHERE id = ?", productId)!;
  });
}

export function adminRemoveHighlight(actor: { id: string; name: string }, productId: string): void {
  transaction((db) => {
    const product = getOne<Product>(db, "SELECT * FROM products WHERE id = ?", productId);
    if (!product) throw new AppError("PRODUCT_NOT_FOUND", "Produk tidak ditemukan.", 404);
    db.prepare(
      "UPDATE products SET isHighlighted = 0, promotionExpiresAt = NULL, updatedAt = ? WHERE id = ?",
    ).run(new Date().toISOString(), productId);
    writeAudit(db, {
      actorId: actor.id,
      actorName: actor.name,
      action: "promosi_dicabut",
      targetType: "product",
      targetId: productId,
      detail: `Promosi produk ${product.name} dicabut admin`,
    });
  });
}
