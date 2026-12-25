"use client";

import Link from "next/link";
import { Flame, MapPin, Plus, Store } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { useCartStore } from "@/stores/cart-store";
import { formatNumber, formatRupiah } from "@/lib/format";
import type { ProductView } from "@/types/models";
import { cn } from "@/lib/utils";

export function ProductCard({ product, className }: { product: ProductView; className?: string }) {
  const addItem = useCartStore((s) => s.addItem);
  const openDrawer = useCartStore((s) => s.openDrawer);
  const soldOut = product.stock <= 0 || product.status !== "Tersedia";
  const closed = Boolean(product.storeIsClosed);

  function handleAdd() {
    if (closed) {
      toast.error("Toko sedang tutup. Produk belum dapat dipesan.");
      return;
    }
    if (soldOut) {
      toast.error("Stok produk sedang habis.");
      return;
    }
    const result = addItem({
      productId: product.id,
      name: product.name,
      price: product.price,
      image: product.imageUrl || "/images/placeholder-food.svg",
      storeId: product.mitraId,
      storeName: product.storeName,
      stock: product.stock,
      storeOpen: !closed,
    });
    if (result.ok) {
      toast.success(`${product.name} ditambahkan ke keranjang`, {
        action: { label: "Lihat", onClick: () => openDrawer() },
      });
    } else {
      toast.error(result.message ?? "Tidak dapat menambahkan produk.");
    }
  }

  return (
    <article
      className={cn(
        "group flex flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-soft)] transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-[var(--shadow-lift)]",
        className,
      )}
    >
      <Link href={`/products/${product.id}`} className="relative block aspect-[4/3] overflow-hidden bg-primary-soft">
        <img
          src={product.imageUrl || "/images/placeholder-food.svg"}
          alt={product.name}
          loading="lazy"
          className={cn(
            "size-full object-cover transition-transform duration-500 group-hover:scale-105",
            (soldOut || closed) && "opacity-70 grayscale-[35%]",
          )}
        />
        <div className="absolute left-2.5 top-2.5 flex flex-wrap gap-1.5">
          {product.highlighted ? (
            <Badge className="border-amber-300/60 bg-accent text-ink shadow-sm">
              <Flame /> Promo
            </Badge>
          ) : null}
          {soldOut ? <Badge variant="muted" className="shadow-sm">Stok habis</Badge> : null}
          {closed ? <Badge variant="danger" className="shadow-sm">Toko tutup</Badge> : null}
        </div>
        {product.distanceKm != null ? (
          <span className="absolute bottom-2.5 right-2.5 rounded-full bg-ink/75 px-2 py-0.5 text-[11px] font-semibold text-white backdrop-blur">
            {product.distanceKm < 1 ? `${Math.round(product.distanceKm * 1000)} m` : `${product.distanceKm.toFixed(1)} km`}
          </span>
        ) : null}
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-[11px] font-semibold uppercase tracking-wide text-primary">{product.categoryName}</span>
          {product.soldCount > 0 ? (
            <span className="shrink-0 text-[11px] text-muted">{formatNumber(product.soldCount)} terjual</span>
          ) : null}
        </div>
        <Link href={`/products/${product.id}`} className="mt-1.5">
          <h3 className="line-clamp-2 font-display text-[15px] font-bold leading-snug text-ink transition-colors group-hover:text-primary">
            {product.name}
          </h3>
        </Link>
        <div className="mt-1.5 flex items-center gap-1 text-xs text-muted">
          <MapPin className="size-3.5 shrink-0" />
          {product.storeHasPage ? (
            <Link href={`/stores/${product.mitraId}`} className="truncate font-medium hover:text-primary hover:underline">
              {product.storeName}
            </Link>
          ) : (
            <span className="truncate">{product.storeName}</span>
          )}
        </div>
        <div className="mt-3 flex items-end justify-between gap-2 pt-1">
          <div>
            <p className="font-display text-lg font-extrabold tracking-tight text-ink">{formatRupiah(product.price)}</p>
            {product.stock > 0 && product.stock <= 5 ? (
              <p className="text-[11px] font-medium text-amber-700">Sisa {product.stock} porsi</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={handleAdd}
            disabled={soldOut || closed}
            aria-label={`Tambah ${product.name} ke keranjang`}
            className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-white shadow-sm transition hover:bg-primary-dark active:scale-95 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            <Plus className="size-5" />
          </button>
        </div>
      </div>
    </article>
  );
}

export function ProductGrid({ products, className }: { products: ProductView[]; className?: string }) {
  if (products.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-line bg-surface p-10 text-center">
        <Store className="mx-auto size-8 text-muted" />
        <p className="mt-3 font-display font-bold text-ink">Belum ada produk yang cocok</p>
        <p className="mt-1 text-sm text-muted">Coba ubah kata kunci, kategori, atau rentang harga.</p>
      </div>
    );
  }
  return (
    <div className={cn("grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-4", className)}>
      {products.map((p) => (
        <ProductCard key={p.id} product={p} />
      ))}
    </div>
  );
}
