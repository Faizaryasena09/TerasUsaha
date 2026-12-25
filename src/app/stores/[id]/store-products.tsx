"use client";

import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { ProductGrid } from "@/components/shared/product-card";
import type { ProductView } from "@/types/models";

export function StoreProducts({ products }: { products: ProductView[] }) {
  const [q, setQ] = useState("");
  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return products;
    return products.filter((p) => p.name.toLowerCase().includes(term) || p.description.toLowerCase().includes(term) || p.categoryName.toLowerCase().includes(term));
  }, [products, q]);

  return (
    <div>
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Cari produk di toko ini (${products.length} produk)…`} className="pl-9" aria-label="Cari produk di toko" />
        {q ? (
          <button type="button" onClick={() => setQ("")} aria-label="Bersihkan pencarian" className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-lg text-muted hover:bg-primary-soft">
            <X className="size-4" />
          </button>
        ) : null}
      </div>
      <div className="mt-5">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line bg-surface p-8 text-center text-sm text-muted">
            Tidak ada produk yang cocok dengan &ldquo;{q}&rdquo;.
          </div>
        ) : (
          <ProductGrid products={filtered} />
        )}
      </div>
    </div>
  );
}
