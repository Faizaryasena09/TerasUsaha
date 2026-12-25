import { maxRedeemBlocks, POINT_RULES } from "@/config/business";

export interface PricedLine {
  productId: string;
  name: string;
  price: number;
  qty: number;
  mitraId: string;
  storeName: string;
}

export interface StoreGroup {
  mitraId: string;
  storeName: string;
  items: PricedLine[];
  subtotal: number;
}

export interface CheckoutTotals {
  subtotal: number;
  discount: number;
  total: number;
  pointsUsed: number;
  usedBlocks: number;
  maxBlocks: number;
}

export function groupLinesByStore(lines: PricedLine[]): StoreGroup[] {
  const map = new Map<string, StoreGroup>();
  for (const line of lines) {
    let group = map.get(line.mitraId);
    if (!group) {
      group = { mitraId: line.mitraId, storeName: line.storeName, items: [], subtotal: 0 };
      map.set(line.mitraId, group);
    }
    group.items.push(line);
    group.subtotal += line.price * line.qty;
  }
  return [...map.values()];
}

/**
 * Menghitung total checkout. Blok redeem dibatasi oleh poin pengguna DAN subtotal,
 * sehingga total tidak pernah negatif dan poin tidak pernah negatif.
 */
export function computeCheckoutTotals(
  lines: Pick<PricedLine, "price" | "qty">[],
  requestedBlocks: number,
  userPoints: number,
): CheckoutTotals {
  const subtotal = lines.reduce((sum, l) => sum + l.price * l.qty, 0);
  const maxBlocks = maxRedeemBlocks(userPoints, subtotal);
  const usedBlocks = Math.max(0, Math.min(Math.floor(Number(requestedBlocks) || 0), maxBlocks));
  const discount = usedBlocks * POINT_RULES.redeemBlockValue;
  const pointsUsed = usedBlocks * POINT_RULES.redeemBlockPoints;
  return {
    subtotal,
    discount,
    total: Math.max(0, subtotal - discount),
    pointsUsed,
    usedBlocks,
    maxBlocks,
  };
}

/**
 * Mengalokasikan diskon poin ke tiap toko secara proporsional terhadap subtotal.
 * Pembulatan ke bawah per toko, sisa rupiah dibagikan dari toko terakhir yang masih
 * memiliki kapasitas. Jumlah alokasi selalu sama dengan diskon (dan ≤ subtotal toko).
 *
 * Aturan lama (LarisinYuk) membebankan seluruh diskon ke order pertama; alokasi
 * proporsional dipilih agar adil untuk multi-toko dan tetap konsisten dengan total.
 */
export function allocateDiscount(storeSubtotals: number[], discount: number): number[] {
  const total = storeSubtotals.reduce((sum, s) => sum + Math.max(0, s), 0);
  const allocations = storeSubtotals.map(() => 0);
  if (discount <= 0 || total <= 0) return allocations;

  const target = Math.min(Math.floor(discount), total);
  let remaining = target;

  storeSubtotals.forEach((raw, index) => {
    const subtotal = Math.max(0, raw);
    const share = Math.min(subtotal, Math.floor((target * subtotal) / total));
    allocations[index] = share;
    remaining -= share;
  });

  let guard = 0;
  while (remaining > 0 && guard < storeSubtotals.length * 2 + 5) {
    let progressed = false;
    for (let i = storeSubtotals.length - 1; i >= 0 && remaining > 0; i -= 1) {
      if (allocations[i] < Math.max(0, storeSubtotals[i])) {
        allocations[i] += 1;
        remaining -= 1;
        progressed = true;
      }
    }
    if (!progressed) break;
    guard += 1;
  }

  return allocations;
}

/**
 * Mengalokasikan sejumlah blok redeem (masing-masing 300 poin) ke tiap toko
 * dengan metode sisa terbesar (largest remainder), agar refund poin per order akurat.
 */
export function allocateRedeemBlocks(storeSubtotals: number[], blocks: number): number[] {
  const total = storeSubtotals.reduce((sum, s) => sum + Math.max(0, s), 0);
  const result = storeSubtotals.map(() => 0);
  const blockCount = Math.max(0, Math.floor(blocks));
  if (blockCount === 0 || total <= 0) return result;

  const remainders: { index: number; fraction: number }[] = [];
  let assigned = 0;
  storeSubtotals.forEach((raw, index) => {
    const subtotal = Math.max(0, raw);
    const exact = (blockCount * subtotal) / total;
    const base = Math.floor(exact);
    result[index] = base;
    assigned += base;
    remainders.push({ index, fraction: exact - base });
  });

  remainders.sort((a, b) => b.fraction - a.fraction || a.index - b.index);
  let leftover = blockCount - assigned;
  for (let i = 0; i < remainders.length && leftover > 0; i += 1) {
    result[remainders[i].index] += 1;
    leftover -= 1;
  }
  return result;
}
