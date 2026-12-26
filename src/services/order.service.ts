import type { DatabaseSync } from "node:sqlite";
import { getDb, transaction } from "@/lib/db/connection";
import { AppError } from "@/lib/errors";
import { BUSINESS, getPlanLimits } from "@/config/business";
import { ORDER_STATUSES, ORDER_STATUS_LABEL, type OrderStatus, type UserRole } from "@/constants/status";
import { canTransition, isTerminalStatus, type TransitionActor } from "@/lib/business/order-status";
import { addPoints, addWallet, getAll, getOne, writeAudit } from "./ledger.service";
import { awardStampForCompletedOrder } from "./stamp.service";
import { newId } from "@/lib/utils";
import type { Order, OrderEvent, OrderItem, OrderWithItems, User } from "@/types/models";

export interface OrderActor {
  id: string;
  name: string;
  role: UserRole;
}

type SqlValue = string | number | null;

function hydrateOrders(db: DatabaseSync, orders: Order[], withEvents = false): OrderWithItems[] {
  if (orders.length === 0) return [];
  const ids = orders.map((o) => o.id);
  const placeholders = ids.map(() => "?").join(",");
  const items = getAll<OrderItem>(
    db,
    `SELECT * FROM order_items WHERE orderId IN (${placeholders}) ORDER BY rowid ASC`,
    ...ids,
  );
  const events = withEvents
    ? getAll<OrderEvent>(
        db,
        `SELECT * FROM order_events WHERE orderId IN (${placeholders}) ORDER BY createdAt ASC, rowid ASC`,
        ...ids,
      )
    : [];

  const itemMap = new Map<string, OrderItem[]>();
  for (const item of items) {
    const list = itemMap.get(item.orderId) ?? [];
    list.push(item);
    itemMap.set(item.orderId, list);
  }
  const eventMap = new Map<string, OrderEvent[]>();
  for (const event of events) {
    const list = eventMap.get(event.orderId) ?? [];
    list.push(event);
    eventMap.set(event.orderId, list);
  }

  return orders.map((order) => ({
    ...order,
    items: itemMap.get(order.id) ?? [],
    ...(withEvents ? { events: eventMap.get(order.id) ?? [] } : {}),
  }));
}

export function getOrderById(db: DatabaseSync, orderId: string): Order | undefined {
  return getOne<Order>(db, "SELECT * FROM orders WHERE id = ?", orderId);
}

export interface MitraPaymentInfo {
  storeName: string;
  phone: string | null;
  danaNumber: string | null;
  gopayNumber: string | null;
  bankAccount: string | null;
  qrisUrl: string | null;
}

/** Tujuan pembayaran transfer/QRIS manual milik mitra penjual. */
export function getMitraPaymentInfo(mitraId: string): MitraPaymentInfo | null {
  const mitra = getOne<User>(getDb(), "SELECT * FROM users WHERE id = ?", mitraId);
  if (!mitra) return null;
  return {
    storeName: mitra.storeName ?? mitra.name,
    phone: mitra.phone || null,
    danaNumber: mitra.danaNumber,
    gopayNumber: mitra.gopayNumber,
    bankAccount: mitra.bankAccount,
    qrisUrl: mitra.qrisUrl,
  };
}

export function getOrderDetail(orderId: string): OrderWithItems | null {
  const db = getDb();
  const order = getOne<Order>(db, "SELECT * FROM orders WHERE id = ?", orderId);
  if (!order) return null;
  const [hydrated] = hydrateOrders(db, [order], true);
  const buyer = getOne<{ email: string }>(db, "SELECT email FROM users WHERE id = ?", order.userId);
  const mitra = getOne<{ phone: string | null }>(db, "SELECT phone FROM users WHERE id = ?", order.mitraId);
  return { ...hydrated, buyerEmail: buyer?.email, mitraPhone: mitra?.phone ?? null };
}

export function listOrdersForUser(userId: string): OrderWithItems[] {
  const db = getDb();
  const orders = getAll<Order>(db, "SELECT * FROM orders WHERE userId = ? ORDER BY createdAt DESC", userId);
  return hydrateOrders(db, orders);
}

export function listOrdersForMitra(mitraId: string, limit = 300): OrderWithItems[] {
  const db = getDb();
  const orders = getAll<Order>(
    db,
    "SELECT * FROM orders WHERE mitraId = ? ORDER BY createdAt DESC LIMIT ?",
    mitraId,
    limit,
  );
  return hydrateOrders(db, orders);
}

export function listAllOrders(options: { status?: string; q?: string; limit?: number } = {}): OrderWithItems[] {
  const db = getDb();
  const where: string[] = [];
  const params: SqlValue[] = [];
  if (options.status && (ORDER_STATUSES as readonly string[]).includes(options.status)) {
    where.push("status = ?");
    params.push(options.status);
  }
  if (options.q?.trim()) {
    const like = `%${options.q.trim()}%`;
    where.push("(orderNumber LIKE ? OR userName LIKE ? OR storeName LIKE ?)");
    params.push(like, like, like);
  }
  const sql = `SELECT * FROM orders ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY createdAt DESC LIMIT ?`;
  const orders = getAll<Order>(db, sql, ...params, Math.min(options.limit ?? 300, 1000));
  return hydrateOrders(db, orders);
}

export function countOrdersByStatusForMitra(mitraId: string): Record<string, number> {
  const db = getDb();
  const rows = getAll<{ status: string; c: number }>(
    db,
    "SELECT status, COUNT(*) AS c FROM orders WHERE mitraId = ? GROUP BY status",
    mitraId,
  );
  const counts: Record<string, number> = {};
  for (const row of rows) counts[row.status] = row.c;
  return counts;
}

function insertOrderEvent(
  db: DatabaseSync,
  input: {
    orderId: string;
    actorId: string | null;
    actorName: string;
    actorRole: string;
    action: string;
    fromStatus: string | null;
    toStatus: string | null;
    note: string | null;
    createdAt: string;
  },
): void {
  db.prepare(
    `INSERT INTO order_events (id, orderId, actorId, actorName, actorRole, action, fromStatus, toStatus, note, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    newId("oev"),
    input.orderId,
    input.actorId,
    input.actorName,
    input.actorRole,
    input.action,
    input.fromStatus,
    input.toStatus,
    input.note,
    input.createdAt,
  );
}

const DEFAULT_NOTES: Partial<Record<OrderStatus, string>> = {
  diproses: "Pembayaran terverifikasi. Pesanan mulai diproses.",
  siap: "Pesanan siap diambil / dikirim.",
  selesai: "Pesanan telah selesai.",
  ditolak: "Pesanan ditolak.",
  dibatalkan: "Pesanan dibatalkan.",
};

/**
 * Efek samping transisi status (wajib dipanggil di dalam transaksi):
 * - diproses: tandai pembayaran terverifikasi
 * - selesai: beri poin pembeli & mitra (idempotent), catat biaya admin
 * - dibatalkan/ditolak: kembalikan stok, refund saldo (jika dibayar via saldo) & poin
 */
export function applyOrderTransition(
  db: DatabaseSync,
  order: Order,
  toStatus: OrderStatus,
  actor: { id: string | null; name: string; role: string },
  note?: string | null,
): string {
  const now = new Date();
  const nowIso = now.toISOString();
  const update: Record<string, SqlValue> = { status: toStatus, updatedAt: nowIso };
  let action = "status_diubah";
  let message = `Status pesanan ${order.orderNumber} diubah menjadi ${ORDER_STATUS_LABEL[toStatus]}.`;

  const items = getAll<OrderItem>(db, "SELECT * FROM order_items WHERE orderId = ?", order.id);
  const portions = items.reduce((sum, item) => sum + item.qty, 0);

  if (toStatus === "diproses") {
    update.paymentVerified = 1;
    update.paymentVerifiedAt = nowIso;
    update.paidAt = order.paidAt ?? nowIso;
    action = "pembayaran_diverifikasi";
    message = `Pembayaran pesanan ${order.orderNumber} terverifikasi dan pesanan siap diproses.`;
  }

  if (toStatus === "siap") {
    action = "pesanan_siap";
    message = `Pesanan ${order.orderNumber} ditandai siap diambil / dikirim.`;
  }

  if (toStatus === "selesai") {
    if (!order.pointsAwarded) {
      const mitra = getOne<User>(db, "SELECT * FROM users WHERE id = ?", order.mitraId);
      const adminFee = portions * getPlanLimits(mitra ?? {}, now).adminFeePerPortion;
      const buyerPoints = portions * BUSINESS.points.customerPerPortion;
      const mitraPoints = portions * BUSINESS.points.mitraPerPortion;

      addPoints(db, {
        userId: order.userId,
        type: "belanja",
        amount: buyerPoints,
        referenceType: "order",
        referenceId: order.id,
        note: `Poin belanja ${portions} porsi (${order.orderNumber})`,
      });
      if (mitra) {
        addPoints(db, {
          userId: order.mitraId,
          type: "penjualan",
          amount: mitraPoints,
          referenceType: "order",
          referenceId: order.id,
          note: `Poin penjualan ${portions} porsi (${order.orderNumber})`,
        });
      }

      update.pointsAwarded = 1;
      update.adminFeeTotal = adminFee;
      update.completedAt = nowIso;
      update.paidAt = order.paidAt ?? nowIso;
      update.paymentVerified = 1;
      update.paymentVerifiedAt = order.paymentVerifiedAt ?? nowIso;
      try {
        awardStampForCompletedOrder(db, {
          orderId: order.id,
          mitraId: order.mitraId,
          customerId: order.userId,
          actorName: "Sistem",
        });
      } catch {
        // Stempel bersifat pelengkap; jangan gagalkan penyelesaian pesanan.
      }
      message = `Pesanan ${order.orderNumber} selesai. Pembeli mendapat ${buyerPoints} poin, mitra mendapat ${mitraPoints} poin.`;
    } else {
      update.completedAt = order.completedAt ?? nowIso;
    }
    action = "pesanan_selesai";
  }

  if (toStatus === "dibatalkan" || toStatus === "ditolak") {
    for (const item of items) {
      db.prepare(
        `UPDATE products
         SET stock = stock + ?,
             status = CASE WHEN status = 'Nonaktif' THEN status ELSE 'Tersedia' END,
             updatedAt = ?
         WHERE id = ?`,
      ).run(item.qty, nowIso, item.productId);
    }

    const alreadyPaid = order.paymentVerified === 1;
    if (alreadyPaid && order.paymentMethod === "saldo" && order.totalPrice > 0) {
      addWallet(db, {
        userId: order.userId,
        type: "refund",
        amount: order.totalPrice,
        referenceType: "order",
        referenceId: order.id,
        note: `Refund pesanan ${order.orderNumber}`,
      });
    }
    if (order.pointsUsed > 0) {
      addPoints(db, {
        userId: order.userId,
        type: "refund",
        amount: order.pointsUsed,
        referenceType: "order",
        referenceId: order.id,
        note: `Pengembalian poin pesanan ${order.orderNumber}`,
      });
    }

    update.cancelledAt = nowIso;
    action = toStatus === "ditolak" ? "pesanan_ditolak" : "pesanan_dibatalkan";
    message =
      toStatus === "ditolak"
        ? `Pesanan ${order.orderNumber} ditolak. Stok telah dikembalikan.`
        : `Pesanan ${order.orderNumber} dibatalkan. Stok telah dikembalikan.`;
  }

  const keys = Object.keys(update);
  db.prepare(`UPDATE orders SET ${keys.map((k) => `"${k}" = ?`).join(", ")} WHERE id = ?`).run(
    ...keys.map((k) => update[k]),
    order.id,
  );

  insertOrderEvent(db, {
    orderId: order.id,
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action,
    fromStatus: order.status,
    toStatus,
    note: note?.trim() || DEFAULT_NOTES[toStatus] || null,
    createdAt: nowIso,
  });

  return message;
}

/** Mengubah status pesanan dengan validasi peran, kepemilikan, dan matriks transisi. */
export function transitionOrder(
  actor: OrderActor,
  orderId: string,
  toStatus: string,
  note?: string | null,
): { ok: true; message: string; order: Order } {
  if (!(ORDER_STATUSES as readonly string[]).includes(toStatus)) {
    throw new AppError("INVALID_STATUS", "Status pesanan tidak dikenal.");
  }
  const target = toStatus as OrderStatus;

  return transaction((db) => {
    const order = getOrderById(db, orderId);
    if (!order) throw new AppError("ORDER_NOT_FOUND", "Pesanan tidak ditemukan.", 404);

    let kind: TransitionActor;
    if (actor.role === "admin") kind = "admin";
    else if (actor.role === "mitra" && order.mitraId === actor.id) kind = "mitra";
    else if (order.userId === actor.id) kind = "customer";
    else throw new AppError("FORBIDDEN", "Anda tidak memiliki akses ke pesanan ini.", 403);

    if (kind === "customer" && target === "menunggu_verifikasi") {
      throw new AppError("USE_UPLOAD_PROOF", "Unggah bukti pembayaran melalui tombol unggah bukti.");
    }
    if (isTerminalStatus(order.status)) {
      throw new AppError("ORDER_FINAL", "Pesanan sudah final dan tidak dapat diubah lagi.");
    }
    if (!canTransition(order.status, target, kind)) {
      throw new AppError(
        "INVALID_TRANSITION",
        `Status tidak dapat diubah dari "${ORDER_STATUS_LABEL[order.status]}" menjadi "${ORDER_STATUS_LABEL[target]}".`,
      );
    }
    if (target === "ditolak" && (!note || note.trim().length < 3)) {
      throw new AppError("NOTE_REQUIRED", "Tuliskan alasan penolakan pesanan.");
    }

    const message = applyOrderTransition(db, order, target, { id: actor.id, name: actor.name, role: kind }, note);

    if (kind === "admin") {
      writeAudit(db, {
        actorId: actor.id,
        actorName: actor.name,
        action: `order_${target}`,
        targetType: "order",
        targetId: order.id,
        detail: `${order.orderNumber}: ${ORDER_STATUS_LABEL[order.status]} → ${ORDER_STATUS_LABEL[target]}${
          note ? ` (${note})` : ""
        }`,
      });
    }

    const fresh = getOrderById(db, order.id)!;
    return { ok: true as const, message, order: fresh };
  });
}

/** Pelanggan mengunggah / mengganti bukti transfer. Status menjadi menunggu_verifikasi. */
export function uploadOrderProof(userId: string, orderId: string, proofUrl: string): { ok: true; message: string } {
  if (!proofUrl || proofUrl.length > 500) {
    throw new AppError("INVALID_PROOF", "Bukti pembayaran tidak valid.");
  }
  return transaction((db) => {
    const order = getOrderById(db, orderId);
    if (!order || order.userId !== userId) {
      throw new AppError("ORDER_NOT_FOUND", "Pesanan tidak ditemukan.", 404);
    }
    if (order.paymentMethod === "saldo") {
      throw new AppError("NO_PROOF_NEEDED", "Pesanan ini sudah dibayar dengan TerasPay.");
    }
    if (isTerminalStatus(order.status)) {
      throw new AppError("ORDER_FINAL", "Pesanan sudah final dan tidak dapat diubah lagi.");
    }
    if (order.status !== "menunggu_pembayaran" && order.status !== "menunggu_verifikasi") {
      throw new AppError("INVALID_TRANSITION", "Bukti pembayaran tidak dapat diunggah pada status pesanan ini.");
    }

    const nowIso = new Date().toISOString();
    db.prepare(
      "UPDATE orders SET paymentProofUrl = ?, status = 'menunggu_verifikasi', updatedAt = ? WHERE id = ?",
    ).run(proofUrl, nowIso, order.id);

    insertOrderEvent(db, {
      orderId: order.id,
      actorId: userId,
      actorName: order.userName,
      actorRole: "customer",
      action: "bukti_diunggah",
      fromStatus: order.status,
      toStatus: "menunggu_verifikasi",
      note: order.status === "menunggu_verifikasi" ? "Bukti pembayaran diperbarui" : "Bukti pembayaran diunggah",
      createdAt: nowIso,
    });

    return {
      ok: true as const,
      message: `Bukti pembayaran pesanan ${order.orderNumber} terkirim. Menunggu verifikasi mitra.`,
    };
  });
}

/** Dipanggil maintenance untuk pesanan transfer yang melewati batas 30 menit. */
export function expireUnpaidOrder(db: DatabaseSync, order: Order): void {
  applyOrderTransition(
    db,
    order,
    "dibatalkan",
    { id: null, name: "Sistem", role: "system" },
    "Dibatalkan otomatis: batas waktu pembayaran 30 menit terlampaui",
  );
}
