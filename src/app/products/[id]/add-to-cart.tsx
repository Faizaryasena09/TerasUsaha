"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Minus, Plus, ShoppingBag, Zap } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useCartStore } from "@/stores/cart-store";
import { formatRupiah } from "@/lib/format";
import type { ProductView } from "@/types/models";

export function AddToCart({ product }: { product: ProductView }) {
  const router = useRouter();
  const addItem = useCartStore((s) => s.addItem);
  const openDrawer = useCartStore((s) => s.openDrawer);
  const [qty, setQty] = useState(1);
  const soldOut = product.stock <= 0 || product.status !== "Tersedia";
  const closed = Boolean(product.storeIsClosed);
  const disabled = soldOut || closed;

  function add(): boolean {
    const result = addItem(
      {
        productId: product.id,
        name: product.name,
        price: product.price,
        image: product.imageUrl || "/images/placeholder-food.svg",
        storeId: product.mitraId,
        storeName: product.storeName,
        stock: product.stock,
        storeOpen: !closed,
      },
      qty,
    );
    if (!result.ok) {
      toast.error(result.message ?? "Tidak dapat menambahkan produk.");
      return false;
    }
    return true;
  }

  return (
    <div className="mt-5 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium text-muted">Jumlah</span>
        <div className="flex items-center rounded-xl border border-line bg-surface">
          <button type="button" aria-label="Kurangi jumlah" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1 || disabled} className="grid size-10 place-items-center text-muted transition hover:text-primary disabled:opacity-40">
            <Minus className="size-4" />
          </button>
          <span className="w-10 text-center font-display text-base font-bold">{qty}</span>
          <button type="button" aria-label="Tambah jumlah" onClick={() => setQty((q) => Math.min(product.stock, 99, q + 1))} disabled={qty >= product.stock || disabled} className="grid size-10 place-items-center text-muted transition hover:text-primary disabled:opacity-40">
            <Plus className="size-4" />
          </button>
        </div>
      </div>

      {disabled ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {closed ? "Toko sedang tutup. Produk ini belum dapat dipesan saat ini." : "Stok produk sedang habis."}
        </div>
      ) : null}

      <div className="grid gap-2 sm:grid-cols-2">
        <Button
          size="lg"
          variant="outline"
          disabled={disabled}
          onClick={() => {
            if (add()) {
              toast.success(`${qty} × ${product.name} masuk keranjang`);
              openDrawer();
            }
          }}
        >
          <ShoppingBag className="size-4" /> Tambah ke Keranjang
        </Button>
        <Button
          size="lg"
          disabled={disabled}
          onClick={() => {
            if (add()) router.push("/checkout");
          }}
        >
          <Zap className="size-4" /> Beli Sekarang · {formatRupiah(product.price * qty)}
        </Button>
      </div>
    </div>
  );
}
