import { getDb, transaction } from "@/lib/db/connection";
import { getAll, getOne } from "./ledger.service";
import type { Order, User } from "@/types/models";
import { expireUnpaidOrder } from "./order.service";

declare global {
   
  var __terasLastMaintenance: number | undefined;
}

const INTERVAL_MS = 15_000;

/**
 * Menjalankan maintenance berkala (paling cepat sekali per 15 detik per proses):
 * 1. Membatalkan pesanan transfer yang melewati batas pembayaran 30 menit (stok dikembalikan).
 * 2. Menandai top-up kedaluwarsa (admin tetap dapat menyetujui terlambat).
 * 3. Menonaktifkan langganan TerasPlus/TerasGo yang kedaluwarsa & menurunkan banner mitra terkait.
 * 4. Membersihkan banner produk yang masa promosinya habis.
 * 5. Menghapus sesi login yang kedaluwarsa.
 */
export function maybeRunMaintenance(): void {
  if (Date.now() - (globalThis.__terasLastMaintenance ?? 0) < INTERVAL_MS) return;
  try {
    runMaintenance();
  } catch (error) {
    console.error("[TerasUsaha] Maintenance gagal:", error);
  }
}

export function runMaintenance(force = false): void {
  if (!force && Date.now() - (globalThis.__terasLastMaintenance ?? 0) < INTERVAL_MS) return;
  globalThis.__terasLastMaintenance = Date.now();

  transaction((db) => {
    const now = new Date();
    const nowIso = now.toISOString();

    // 1. Pesanan transfer kedaluwarsa
    const overdueOrders = getAll<Order>(
      db,
      "SELECT * FROM orders WHERE status = 'menunggu_pembayaran' AND expiresAt IS NOT NULL AND expiresAt <= ?",
      nowIso,
    );
    for (const order of overdueOrders) {
      expireUnpaidOrder(db, order);
    }

    // 2. Top-up kedaluwarsa
    db.prepare(
      `UPDATE topups SET status = 'kedaluwarsa', updatedAt = ?
       WHERE status IN ('menunggu_pembayaran','menunggu_verifikasi') AND expiresAt <= ?`,
    ).run(nowIso, nowIso);

    // 3. Langganan kedaluwarsa
    const mitras = getAll<User>(
      db,
      `SELECT * FROM users
       WHERE role = 'mitra' AND (
         (isGo = 1 AND goExpiresAt IS NOT NULL AND goExpiresAt <= ?) OR
         (isPlus = 1 AND plusExpiresAt IS NOT NULL AND plusExpiresAt <= ?)
       )`,
      nowIso,
      nowIso,
    );
    for (const mitra of mitras) {
      const goExpired = Boolean(mitra.isGo) && !!mitra.goExpiresAt && mitra.goExpiresAt <= nowIso;
      const plusExpired = Boolean(mitra.isPlus) && !!mitra.plusExpiresAt && mitra.plusExpiresAt <= nowIso;
      if (!goExpired && !plusExpired) continue;

      db.prepare(
        `UPDATE users SET
           isGo = CASE WHEN ? THEN 0 ELSE isGo END,
           goExpiresAt = CASE WHEN ? THEN NULL ELSE goExpiresAt END,
           isPlus = CASE WHEN ? THEN 0 ELSE isPlus END,
           plusExpiresAt = CASE WHEN ? THEN NULL ELSE plusExpiresAt END,
           updatedAt = ?
         WHERE id = ?`,
      ).run(goExpired ? 1 : 0, goExpired ? 1 : 0, plusExpired ? 1 : 0, plusExpired ? 1 : 0, nowIso, mitra.id);

      // Legacy: pencabutan langganan menurunkan seluruh banner produk mitra.
      db.prepare(
        "UPDATE products SET isHighlighted = 0, promotionExpiresAt = NULL, updatedAt = ? WHERE mitraId = ? AND isHighlighted = 1",
      ).run(nowIso, mitra.id);
    }

    // 4. Banner produk yang masa promosinya habis
    db.prepare(
      "UPDATE products SET isHighlighted = 0, promotionExpiresAt = NULL, updatedAt = ? WHERE isHighlighted = 1 AND promotionExpiresAt IS NOT NULL AND promotionExpiresAt <= ?",
    ).run(nowIso, nowIso);

    db.prepare(
      "UPDATE memberships SET status = 'kedaluwarsa' WHERE status = 'aktif' AND endsAt <= ?",
    ).run(nowIso);

    // 5. Sesi kedaluwarsa
    db.prepare("DELETE FROM sessions WHERE expiresAt <= ?").run(nowIso);

    // Catat waktu maintenance terakhir agar dapat ditampilkan di status sistem.
    db.prepare(
      "INSERT INTO meta (key, value) VALUES ('lastMaintenanceAt', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    ).run(nowIso);
  });
}

/** Ringkasan untuk status sistem (admin). */
export function getMaintenanceInfo(): { lastRunAt: string | null } {
  const row = getOne<{ value: string }>(getDb(), "SELECT value FROM meta WHERE key = 'lastMaintenanceAt'");
  return { lastRunAt: row?.value ?? null };
}
