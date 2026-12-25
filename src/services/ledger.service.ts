import type { DatabaseSync } from "node:sqlite";
import { AppError } from "@/lib/errors";
import { newId } from "@/lib/utils";

type Param = string | number | null;

/**
 * Buku besar saldo (wallet ledger). Setiap perubahan saldo WAJIB melalui fungsi ini
 * agar saldo pengguna dan riwayat transaksi selalu konsisten dalam transaksi yang sama.
 * Melempar AppError bila saldo tidak mencukupi (saldo tidak pernah negatif).
 */
export function addWallet(
  db: DatabaseSync,
  input: {
    userId: string;
    type: string;
    amount: number;
    referenceType?: string | null;
    referenceId?: string | null;
    note?: string | null;
    createdAt?: string;
  },
): number {
  const amount = Math.round(input.amount);
  if (!Number.isFinite(amount) || amount === 0) {
    throw new AppError("INVALID_AMOUNT", "Nominal transaksi saldo tidak valid.");
  }
  const row = db.prepare("SELECT balance FROM users WHERE id = ?").get(input.userId) as
    | { balance: number }
    | undefined;
  if (!row) throw new AppError("USER_NOT_FOUND", "Pengguna tidak ditemukan.", 404);

  const next = row.balance + amount;
  if (next < 0) {
    throw new AppError("INSUFFICIENT_BALANCE", "Saldo tidak mencukupi untuk transaksi ini.");
  }
  const createdAt = input.createdAt ?? new Date().toISOString();
  db.prepare("UPDATE users SET balance = ?, updatedAt = ? WHERE id = ?").run(next, createdAt, input.userId);
  db.prepare(
    `INSERT INTO wallet_transactions (id, userId, type, amount, balanceAfter, referenceType, referenceId, note, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    newId("wtx"),
    input.userId,
    input.type,
    amount,
    next,
    input.referenceType ?? null,
    input.referenceId ?? null,
    input.note ?? null,
    createdAt,
  );
  return next;
}

/**
 * Buku besar poin loyalitas. Poin tidak pernah negatif.
 */
export function addPoints(
  db: DatabaseSync,
  input: {
    userId: string;
    type: string;
    amount: number;
    referenceType?: string | null;
    referenceId?: string | null;
    note?: string | null;
    createdAt?: string;
  },
): number {
  const amount = Math.round(input.amount);
  if (!Number.isFinite(amount) || amount === 0) {
    throw new AppError("INVALID_AMOUNT", "Jumlah poin tidak valid.");
  }
  const row = db.prepare("SELECT points FROM users WHERE id = ?").get(input.userId) as
    | { points: number }
    | undefined;
  if (!row) throw new AppError("USER_NOT_FOUND", "Pengguna tidak ditemukan.", 404);

  const next = row.points + amount;
  if (next < 0) {
    throw new AppError("INSUFFICIENT_POINTS", "Poin tidak mencukupi untuk transaksi ini.");
  }
  const createdAt = input.createdAt ?? new Date().toISOString();
  db.prepare("UPDATE users SET points = ?, updatedAt = ? WHERE id = ?").run(next, createdAt, input.userId);
  db.prepare(
    `INSERT INTO point_transactions (id, userId, type, amount, balanceAfter, referenceType, referenceId, note, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    newId("ptx"),
    input.userId,
    input.type,
    amount,
    next,
    input.referenceType ?? null,
    input.referenceId ?? null,
    input.note ?? null,
    createdAt,
  );
  return next;
}

/** Catat aksi administratif / sistem ke audit log. */
export function writeAudit(
  db: DatabaseSync,
  input: {
    actorId?: string | null;
    actorName?: string;
    action: string;
    targetType?: string | null;
    targetId?: string | null;
    detail?: string | null;
    createdAt?: string;
  },
): void {
  db.prepare(
    `INSERT INTO audit_logs (id, actorId, actorName, action, targetType, targetId, detail, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    newId("aud"),
    input.actorId ?? null,
    input.actorName ?? "Sistem",
    input.action,
    input.targetType ?? null,
    input.targetId ?? null,
    input.detail ?? null,
    input.createdAt ?? new Date().toISOString(),
  );
}

/** Helper query generik untuk menghindari pengulangan cast. */
export function getOne<T>(db: DatabaseSync, sql: string, ...params: Param[]): T | undefined {
  return db.prepare(sql).get(...params) as T | undefined;
}

export function getAll<T>(db: DatabaseSync, sql: string, ...params: Param[]): T[] {
  return db.prepare(sql).all(...params) as unknown as T[];
}

export function run(db: DatabaseSync, sql: string, ...params: Param[]): number {
  return Number(db.prepare(sql).run(...params).changes);
}
