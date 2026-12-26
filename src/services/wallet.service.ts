import { getDb, transaction } from "@/lib/db/connection";
import { AppError } from "@/lib/errors";
import { BUSINESS } from "@/config/business";
import { addWallet, getAll, getOne, run, writeAudit } from "./ledger.service";
import { newId } from "@/lib/utils";
import type { PointTransaction, Topup, TopupWithUser, User, WalletTransaction } from "@/types/models";

export interface PaymentDestination {
  qrisUrl: string | null;
  danaNumber: string | null;
  gopayNumber: string | null;
  bankAccount: string | null;
}

/** Tujuan pembayaran top up saldo = data pembayaran milik akun admin utama. */
export function getAdminPaymentInfo(): PaymentDestination {
  const admin = getOne<User>(
    getDb(),
    "SELECT * FROM users WHERE role = 'admin' AND deletedAt IS NULL ORDER BY createdAt ASC LIMIT 1",
  );
  return {
    qrisUrl: admin?.qrisUrl ?? null,
    danaNumber: admin?.danaNumber ?? null,
    gopayNumber: admin?.gopayNumber ?? null,
    bankAccount: admin?.bankAccount ?? null,
  };
}

export function createTopup(userId: string, amountInput: number, note?: string | null): Topup {
  const amount = Math.round(Number(amountInput));
  if (!Number.isFinite(amount) || amount < BUSINESS.topupMinAmount || amount > BUSINESS.topupMaxAmount) {
    throw new AppError(
      "INVALID_AMOUNT",
      `Nominal top up harus antara Rp${BUSINESS.topupMinAmount.toLocaleString("id-ID")} dan Rp${BUSINESS.topupMaxAmount.toLocaleString("id-ID")}.`,
    );
  }
  const db = getDb();
  const now = new Date();
  const nowIso = now.toISOString();
  const id = newId("top");
  db.prepare(
    `INSERT INTO topups (id, userId, amount, proofUrl, status, note, createdAt, updatedAt, expiresAt)
     VALUES (?, ?, ?, NULL, 'menunggu_pembayaran', ?, ?, ?, ?)`,
  ).run(
    id,
    userId,
    amount,
    note?.trim().slice(0, 200) || null,
    nowIso,
    nowIso,
    new Date(now.getTime() + BUSINESS.topupExpiryMinutes * 60_000).toISOString(),
  );
  return getOne<Topup>(db, "SELECT * FROM topups WHERE id = ?", id)!;
}

/** Pelanggan melampirkan bukti transfer. Top-up kedaluwarsa tetap dapat dilengkapi bukti. */
export function attachTopupProof(userId: string, topupId: string, proofUrl: string): Topup {
  const url = proofUrl.trim();
  if (!url || url.length > 500 || !(url.startsWith("/") || url.startsWith("https://"))) {
    throw new AppError("INVALID_PROOF", "Bukti pembayaran tidak valid.");
  }
  return transaction((db) => {
    const topup = getOne<Topup>(db, "SELECT * FROM topups WHERE id = ?", topupId);
    if (!topup || topup.userId !== userId) throw new AppError("TOPUP_NOT_FOUND", "Transaksi top up tidak ditemukan.", 404);
    if (topup.status === "disetujui" || topup.status === "ditolak") {
      throw new AppError("TOPUP_FINAL", "Top up ini sudah diproses dan tidak dapat diubah.");
    }
    const nowIso = new Date().toISOString();
    // Kedaluwarsa yang diberi bukti tetap perlu keputusan admin; status kembali menunggu verifikasi.
    db.prepare("UPDATE topups SET proofUrl = ?, status = 'menunggu_verifikasi', updatedAt = ? WHERE id = ?").run(
      url,
      nowIso,
      topup.id,
    );
    return getOne<Topup>(db, "SELECT * FROM topups WHERE id = ?", topupId)!;
  });
}

/**
 * Menyetujui top up secara idempotent & aman dari double-spend:
 * update status bersyarat (hanya dari status yang belum final) lalu kredit saldo dalam transaksi yang sama.
 */
export function approveTopup(actor: { id: string; name: string }, topupId: string, adminNote?: string | null): Topup {
  return transaction((db) => {
    const topup = getOne<Topup>(db, "SELECT * FROM topups WHERE id = ?", topupId);
    if (!topup) throw new AppError("TOPUP_NOT_FOUND", "Transaksi top up tidak ditemukan.", 404);
    if (topup.status === "disetujui") throw new AppError("TOPUP_ALREADY_APPROVED", "Top up ini sudah disetujui sebelumnya.");
    if (topup.status === "ditolak") throw new AppError("TOPUP_REJECTED", "Top up yang sudah ditolak tidak dapat disetujui.");

    const nowIso = new Date().toISOString();
    const changed = run(
      db,
      `UPDATE topups SET status = 'disetujui', reviewedBy = ?, reviewedAt = ?, updatedAt = ?,
              adminNote = COALESCE(?, adminNote)
       WHERE id = ? AND status IN ('menunggu_pembayaran','menunggu_verifikasi','kedaluwarsa')`,
      actor.id,
      nowIso,
      nowIso,
      adminNote?.trim().slice(0, 300) || null,
      topup.id,
    );
    if (changed !== 1) throw new AppError("TOPUP_STATE_CHANGED", "Status top up berubah, muat ulang halaman.");

    addWallet(db, {
      userId: topup.userId,
      type: "topup",
      amount: topup.amount,
      referenceType: "topup",
      referenceId: topup.id,
      note: `Top up TerasPay #${topup.id} disetujui`,
      createdAt: nowIso,
    });

    writeAudit(db, {
      actorId: actor.id,
      actorName: actor.name,
      action: "topup_disetujui",
      targetType: "topup",
      targetId: topup.id,
      detail: `Top up Rp${topup.amount.toLocaleString("id-ID")} untuk ${topup.userId} disetujui`,
      createdAt: nowIso,
    });

    return getOne<Topup>(db, "SELECT * FROM topups WHERE id = ?", topup.id)!;
  });
}

export function rejectTopup(actor: { id: string; name: string }, topupId: string, reason: string): Topup {
  const adminNote = reason.trim();
  if (adminNote.length < 3) throw new AppError("NOTE_REQUIRED", "Tuliskan alasan penolakan top up.");
  return transaction((db) => {
    const topup = getOne<Topup>(db, "SELECT * FROM topups WHERE id = ?", topupId);
    if (!topup) throw new AppError("TOPUP_NOT_FOUND", "Transaksi top up tidak ditemukan.", 404);
    if (topup.status === "disetujui") throw new AppError("TOPUP_ALREADY_APPROVED", "Top up yang sudah disetujui tidak dapat ditolak.");
    if (topup.status === "ditolak") throw new AppError("TOPUP_ALREADY_REJECTED", "Top up ini sudah ditolak.");

    const nowIso = new Date().toISOString();
    const changed = run(
      db,
      `UPDATE topups SET status = 'ditolak', adminNote = ?, reviewedBy = ?, reviewedAt = ?, updatedAt = ?
       WHERE id = ? AND status IN ('menunggu_pembayaran','menunggu_verifikasi','kedaluwarsa')`,
      adminNote.slice(0, 300),
      actor.id,
      nowIso,
      nowIso,
      topup.id,
    );
    if (changed !== 1) throw new AppError("TOPUP_STATE_CHANGED", "Status top up berubah, muat ulang halaman.");

    writeAudit(db, {
      actorId: actor.id,
      actorName: actor.name,
      action: "topup_ditolak",
      targetType: "topup",
      targetId: topup.id,
      detail: `Top up Rp${topup.amount.toLocaleString("id-ID")} ditolak: ${adminNote}`,
      createdAt: nowIso,
    });
    return getOne<Topup>(db, "SELECT * FROM topups WHERE id = ?", topup.id)!;
  });
}

export function listTopupsForUser(userId: string): Topup[] {
  return getAll<Topup>(getDb(), "SELECT * FROM topups WHERE userId = ? ORDER BY createdAt DESC", userId);
}

export function listTopupsForAdmin(status?: string, limit = 300): TopupWithUser[] {
  const db = getDb();
  const params: (string | number)[] = [];
  let where = "";
  if (status && status !== "semua") {
    where = "WHERE t.status = ?";
    params.push(status);
  }
  return getAll<TopupWithUser>(
    db,
    `SELECT t.*, u.name AS userName, u.email AS userEmail, u.phone AS userPhone, u.storeName AS storeName
     FROM topups t JOIN users u ON u.id = t.userId ${where} ORDER BY t.createdAt DESC LIMIT ?`,
    ...params,
    limit,
  );
}

export function getWalletHistory(userId: string, limit = 100): WalletTransaction[] {
  return getAll<WalletTransaction>(
    getDb(),
    "SELECT * FROM wallet_transactions WHERE userId = ? ORDER BY createdAt DESC, rowid DESC LIMIT ?",
    userId,
    limit,
  );
}

export function listAllWalletTransactions(limit = 200): (WalletTransaction & { userName: string; userEmail: string })[] {
  return getAll(
    getDb(),
    `SELECT w.*, u.name AS userName, u.email AS userEmail FROM wallet_transactions w
     JOIN users u ON u.id = w.userId ORDER BY w.createdAt DESC, w.rowid DESC LIMIT ?`,
    limit,
  );
}

export function getPointHistory(userId: string, limit = 100): PointTransaction[] {
  return getAll<PointTransaction>(
    getDb(),
    "SELECT * FROM point_transactions WHERE userId = ? ORDER BY createdAt DESC, rowid DESC LIMIT ?",
    userId,
    limit,
  );
}
