"use client";

import Link from "next/link";
import { Trash2, Minus, Plus, ShoppingBag, ArrowRight } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useCartStore, cartSubtotal, cartCount } from "@/stores/cart-store";
import { formatRupiah } from "@/lib/format";

export function CartDrawer() {
  const open = useCartStore((s) => s.drawerOpen);
  const close = useCartStore((s) => s.closeDrawer);
  const items = useCartStore((s) => s.items);
  const setQty = useCartStore((s) => s.setQty);
  const removeItem = useCartStore((s) => s.removeItem);
  const subtotal = cartSubtotal(items);

  return (
    <Dialog open={open} onOpenChange={(v) => (v ? null : close())}>
      <DialogContent className="left-auto right-0 top-0 h-dvh max-h-dvh w-full max-w-md translate-x-0 translate-y-0 rounded-none rounded-l-3xl border-y-0 border-r-0 sm:right-0">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShoppingBag className="size-5 text-primary" /> Keranjang Belanja
          </DialogTitle>
          <DialogDescription>
            {items.length > 0 ? `${cartCount(items)} porsi dari ${new Set(items.map((i) => i.storeId)).size} toko` : "Belum ada produk di keranjang."}
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {items.length === 0 ? (
            <div className="grid h-full place-items-center py-12 text-center">
              <div>
                <div className="mx-auto grid size-16 place-items-center rounded-2xl bg-primary-light text-primary">
                  <ShoppingBag className="size-7" />
                </div>
                <p className="mt-4 font-display font-bold text-ink">Keranjang masih kosong</p>
                <p className="mt-1 text-sm text-muted">Yuk, jelajahi produk lokal dari mitra di sekitarmu.</p>
                <Button asChild className="mt-5" onClick={close}>
                  <Link href="/explore">Jelajahi Produk</Link>
                </Button>
              </div>
            </div>
          ) : (
            <ul className="space-y-3">
              {items.map((item) => (
                <li key={item.productId} className="flex gap-3 rounded-2xl border border-line p-3">
                  <img
                    src={item.image || "/images/placeholder-food.svg"}
                    alt={item.name}
                    className="size-20 shrink-0 rounded-xl object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink">{item.name}</p>
                        <p className="truncate text-xs text-muted">{item.storeName}</p>
                      </div>
                      <button
                        type="button"
                        aria-label={`Hapus ${item.name}`}
                        onClick={() => removeItem(item.productId)}
                        className="grid size-7 shrink-0 place-items-center rounded-lg text-muted transition hover:bg-red-50 hover:text-danger"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-primary">{formatRupiah(item.price * item.qty)}</span>
                      <div className="flex items-center rounded-lg border border-line">
                        <button
                          type="button"
                          aria-label="Kurangi"
                          onClick={() => setQty(item.productId, item.qty - 1)}
                          className="grid size-7 place-items-center text-muted hover:text-primary"
                        >
                          <Minus className="size-3.5" />
                        </button>
                        <span className="w-7 text-center text-xs font-semibold">{item.qty}</span>
                        <button
                          type="button"
                          aria-label="Tambah"
                          disabled={item.qty >= item.stock}
                          onClick={() => setQty(item.productId, item.qty + 1)}
                          className="grid size-7 place-items-center text-muted hover:text-primary disabled:opacity-40"
                        >
                          <Plus className="size-3.5" />
                        </button>
                      </div>
                    </div>
                    {!item.storeOpen ? <p className="mt-1 text-[11px] font-medium text-danger">Toko sedang tutup — hapus sebelum checkout.</p> : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {items.length > 0 ? (
          <DialogFooter className="flex-col items-stretch gap-3 sm:flex-col">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted">Subtotal</span>
              <span className="font-display text-xl font-extrabold text-ink">{formatRupiah(subtotal)}</span>
            </div>
            <p className="text-xs text-muted">Diskon poin dapat dipilih saat checkout. Total akhir dihitung ulang di server.</p>
            <DialogClose asChild>
              <Button asChild size="lg" className="w-full">
                <Link href="/checkout">
                  Lanjut ke Checkout <ArrowRight className="size-4" />
                </Link>
              </Button>
            </DialogClose>
            <Button variant="ghost" onClick={close} className="w-full">
              Lanjut Belanja
            </Button>
          </DialogFooter>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
