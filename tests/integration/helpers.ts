import { expect } from "vitest";
import { closeDbForTests, getDb } from "@/lib/db/connection";
import { AppError } from "@/lib/errors";
import type { Membership, Order, Product, Topup, User } from "@/types/models";

/**
 * Menyiapkan database SQLite in-memory baru berisi data demo untuk setiap pengujian.
 * Harus dipanggil sebelum layanan apa pun menyentuh database.
 */
export function freshSeededDb(): void {
  process.env.DATABASE_PATH = ":memory:";
  process.env.SEED_DEMO = "true";
  closeDbForTests();
  getDb();
}

export function closeTestDb(): void {
  closeDbForTests();
}

export function expectAppError(fn: () => unknown, code: string): AppError {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(AppError);
    const appError = error as AppError;
    expect(appError.code).toBe(code);
    return appError;
  }
  throw new Error(`Diharapkan AppError dengan kode "${code}", tetapi tidak ada error yang dilempar.`);
}

export function getUser(id: string): User {
  return getDb().prepare("SELECT * FROM users WHERE id = ?").get(id) as unknown as User;
}

export function getProduct(id: string): Product {
  return getDb().prepare("SELECT * FROM products WHERE id = ?").get(id) as unknown as Product;
}

export function getOrder(id: string): Order {
  return getDb().prepare("SELECT * FROM orders WHERE id = ?").get(id) as unknown as Order;
}

export function getTopup(id: string): Topup {
  return getDb().prepare("SELECT * FROM topups WHERE id = ?").get(id) as unknown as Topup;
}

export function getMembership(id: string): Membership {
  return getDb().prepare("SELECT * FROM memberships WHERE id = ?").get(id) as unknown as Membership;
}

export function countRows(sql: string, ...params: (string | number | null)[]): number {
  return (getDb().prepare(sql).get(...params) as unknown as { c: number }).c;
}

export function addCartItem(userId: string, productId: string, qty: number): void {
  getDb()
    .prepare("INSERT INTO cart_items (userId, productId, qty, updatedAt) VALUES (?, ?, ?, ?)")
    .run(userId, productId, qty, new Date().toISOString());
}

export function setBalance(userId: string, balance: number): void {
  getDb().prepare("UPDATE users SET balance = ? WHERE id = ?").run(balance, userId);
}

export const ADMIN_ACTOR = { id: "usr_admin", name: "Admin TerasUsaha" };
export const SARI_ACTOR = { id: "usr_mitra_sari", name: "Ibu Sari Wulandari", role: "mitra" as const };
export const KOPI_ACTOR = { id: "usr_mitra_kopi", name: "Mas Bayu Pratama", role: "mitra" as const };
export const BUDI_ACTOR = { id: "usr_budi", name: "Budi Santoso", role: "customer" as const };
export const SITI_ACTOR = { id: "usr_siti", name: "Siti Aminah", role: "customer" as const };
export const ADMIN_ORDER_ACTOR = { id: "usr_admin", name: "Admin TerasUsaha", role: "admin" as const };
