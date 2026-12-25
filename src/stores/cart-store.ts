"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

export interface CartItem {
  productId: string;
  name: string;
  price: number;
  image: string;
  storeId: string;
  storeName: string;
  stock: number;
  qty: number;
  storeOpen: boolean;
}

interface CartState {
  items: CartItem[];
  ownerId: string | null;
  hydrated: boolean;
  drawerOpen: boolean;
  addItem: (item: Omit<CartItem, "qty">, qty?: number) => { ok: boolean; message?: string };
  setQty: (productId: string, qty: number) => void;
  removeItem: (productId: string) => void;
  clear: () => void;
  setOwnerId: (ownerId: string | null) => void;
  replaceItems: (items: CartItem[]) => void;
  openDrawer: () => void;
  closeDrawer: () => void;
  setHydrated: (value: boolean) => void;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      ownerId: null,
      hydrated: false,
      drawerOpen: false,
      addItem: (item, qty = 1) => {
        if (!item.storeOpen) return { ok: false, message: "Toko sedang tutup." };
        if (item.stock <= 0) return { ok: false, message: "Stok produk sedang habis." };
        const existing = get().items.find((i) => i.productId === item.productId);
        const nextQty = Math.min(item.stock, 99, (existing?.qty ?? 0) + qty);
        if (existing && nextQty === existing.qty) return { ok: false, message: `Stok tersisa ${item.stock}.` };
        set((state) => ({
          items: existing
            ? state.items.map((i) => (i.productId === item.productId ? { ...i, ...item, qty: nextQty } : i))
            : [...state.items, { ...item, qty: nextQty }],
        }));
        return { ok: true };
      },
      setQty: (productId, qty) =>
        set((state) => ({
          items: state.items
            .map((i) => (i.productId === productId ? { ...i, qty: Math.max(0, Math.min(i.stock, 99, Math.floor(qty))) } : i))
            .filter((i) => i.qty > 0),
        })),
      removeItem: (productId) => set((state) => ({ items: state.items.filter((i) => i.productId !== productId) })),
      clear: () => set({ items: [] }),
      setOwnerId: (ownerId) => set({ ownerId }),
      replaceItems: (items) => set({ items: items.map((i) => ({ ...i, qty: Math.max(0, Math.min(i.stock, 99, i.qty)) })).filter((i) => i.qty > 0) }),
      openDrawer: () => set({ drawerOpen: true }),
      closeDrawer: () => set({ drawerOpen: false }),
      setHydrated: (value) => set({ hydrated: value }),
    }),
    {
      name: "teras-cart-v1",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ items: state.items, ownerId: state.ownerId }),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated(true);
      },
    },
  ),
);

export function cartCount(items: CartItem[]): number {
  return items.reduce((sum, i) => sum + i.qty, 0);
}

export function cartSubtotal(items: CartItem[]): number {
  return items.reduce((sum, i) => sum + i.price * i.qty, 0);
}
