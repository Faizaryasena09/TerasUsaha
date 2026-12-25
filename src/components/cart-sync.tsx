"use client";

import { useEffect, useRef } from "react";
import { useCartStore, type CartItem } from "@/stores/cart-store";

type ServerItem = {
  productId: string;
  name: string;
  price: number;
  image: string;
  storeId: string;
  storeName: string;
  stock: number;
  qty: number;
  storeOpen: boolean;
};

function toClientItems(items: ServerItem[]): CartItem[] {
  return items.map((i) => ({
    productId: i.productId,
    name: i.name,
    price: i.price,
    image: i.image || "/images/placeholder-food.svg",
    storeId: i.storeId,
    storeName: i.storeName,
    stock: i.stock,
    qty: i.qty,
    storeOpen: i.storeOpen,
  }));
}

/**
 * Menyelaraskan keranjang localStorage dengan keranjang server:
 * - Tamu: keranjang tetap di perangkat.
 * - Login: keranjang tamu digabung ke server (POST /api/cart), lalu keranjang server menjadi acuan.
 * - Perubahan berikutnya disimpan ke server dengan debounce.
 * - Logout: keranjang perangkat dibersihkan agar tidak bocor ke pengguna lain.
 */
export function CartSync({ userId }: { userId: string | null }) {
  const hydrated = useCartStore((s) => s.hydrated);
  const ownerId = useCartStore((s) => s.ownerId);
  const items = useCartStore((s) => s.items);
  const setOwnerId = useCartStore((s) => s.setOwnerId);
  const replaceItems = useCartStore((s) => s.replaceItems);
  const initializedFor = useRef<string | null | undefined>(undefined);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 1) Inisialisasi saat status login berubah.
  useEffect(() => {
    if (!hydrated) return;
    if (initializedFor.current === userId) return;
    initializedFor.current = userId;
    let cancelled = false;

    async function sync() {
      const state = useCartStore.getState();
      if (!userId) {
        if (state.ownerId !== null) {
          state.replaceItems([]);
          state.setOwnerId(null);
        }
        return;
      }
      try {
        if (state.ownerId === userId) {
          // Sudah sinkron di perangkat ini; pulihkan item yang mungkin berubah di server (stok/harga).
          const res = await fetch("/api/cart", { cache: "no-store" });
          if (res.ok && state.items.length > 0) {
            const json = (await res.json()) as { ok: boolean; items?: ServerItem[] };
            if (json.ok && json.items && !cancelled) {
              const byId = new Map(json.items.map((i) => [i.productId, i]));
              const merged = state.items
                .map((local) => {
                  const server = byId.get(local.productId);
                  if (!server) return null;
                  return { ...local, ...toClientItems([server])[0], qty: Math.min(local.qty, server.stock) };
                })
                .filter(Boolean) as CartItem[];
              state.replaceItems(merged);
            }
          }
          return;
        }
        if (state.ownerId === null && state.items.length > 0) {
          const res = await fetch("/api/cart", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ items: state.items.map((i) => ({ productId: i.productId, qty: i.qty })) }),
          });
          const json = (await res.json()) as { ok: boolean; items?: ServerItem[] };
          if (!cancelled && json.ok && json.items) {
            state.replaceItems(toClientItems(json.items));
            state.setOwnerId(userId);
          }
          return;
        }
        // Belum punya keranjang lokal (perangkat baru) atau berganti akun: ambil dari server.
        const res = await fetch("/api/cart", { cache: "no-store" });
        const json = (await res.json()) as { ok: boolean; items?: ServerItem[] };
        if (!cancelled && json.ok && json.items) {
          state.replaceItems(toClientItems(json.items));
          state.setOwnerId(userId);
        }
      } catch {
        // Offline / error jaringan: keranjang lokal tetap dapat dipakai.
      }
    }
    void sync();
    return () => {
      cancelled = true;
    };
  }, [hydrated, userId, ownerId, setOwnerId, replaceItems]);

  // 2) Simpan perubahan keranjang ke server (debounce) setelah inisialisasi.
  useEffect(() => {
    if (!hydrated || !userId || ownerId !== userId) return;
    if (initializedFor.current !== userId) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      void fetch("/api/cart", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: items.map((i) => ({ productId: i.productId, qty: i.qty })) }),
      }).catch(() => undefined);
    }, 800);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [items, hydrated, userId, ownerId]);

  return null;
}
