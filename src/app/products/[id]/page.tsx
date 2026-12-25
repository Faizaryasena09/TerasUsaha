import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  BadgeCheck,
  ChevronRight,
  Clock,
  Gift,
  MapPin,
  PackageCheck,
  ShieldCheck,
  Store,
  Truck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ProductGrid } from "@/components/shared/product-card";
import { StoreMap } from "@/components/maps";
import { getProductById, getRelatedProducts } from "@/services/catalog.service";
import { getEffectivePlan } from "@/config/business";
import { formatNumber, formatRupiah } from "@/lib/format";
import { getDb } from "@/lib/db/connection";
import { getOne } from "@/services/ledger.service";
import type { User } from "@/types/models";
import { AddToCart } from "./add-to-cart";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const product = getProductById(id);
  return { title: product ? product.name : "Produk tidak ditemukan", description: product?.description };
}

export default async function ProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const product = getProductById(id);
  if (!product) notFound();

  const related = getRelatedProducts(product, 4);
  const mitra = getOne<User>(getDb(), "SELECT * FROM users WHERE id = ?", product.mitraId);
  const plan = mitra ? getEffectivePlan(mitra) : "reguler";
  const hasPage = plan !== "reguler";

  return (
    <div className="container-page py-6 sm:py-8">
      <nav className="flex flex-wrap items-center gap-1.5 text-sm text-muted" aria-label="Breadcrumb">
        <Link href="/" className="hover:text-primary">Beranda</Link>
        <ChevronRight className="size-3.5" />
        <Link href="/explore" className="hover:text-primary">Jelajahi</Link>
        <ChevronRight className="size-3.5" />
        <Link href={`/explore?category=${product.categorySlug}`} className="hover:text-primary">{product.categoryName}</Link>
        <ChevronRight className="size-3.5" />
        <span className="truncate font-medium text-ink">{product.name}</span>
      </nav>

      <div className="mt-5 grid gap-6 lg:grid-cols-[1.05fr_0.95fr] lg:gap-10">
        {/* Gambar */}
        <div>
          <div className="relative overflow-hidden rounded-3xl border border-line bg-surface shadow-[var(--shadow-soft)]">
            <div className="relative aspect-[4/3] overflow-hidden bg-primary-soft">
              <img src={product.imageUrl || "/images/placeholder-food.svg"} alt={product.name} className="size-full object-cover" />
              <div className="absolute left-4 top-4 flex flex-wrap gap-2">
                {product.highlighted ? <Badge className="bg-accent text-ink shadow-sm">🔥 Promo Banner Utama</Badge> : null}
                {product.storeIsClosed ? <Badge variant="danger">Toko sedang tutup</Badge> : null}
                {product.stock <= 0 ? <Badge variant="muted">Stok habis</Badge> : null}
              </div>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-3 text-center">
            <div className="rounded-2xl border border-line bg-surface p-3">
              <PackageCheck className="mx-auto size-5 text-primary" />
              <p className="mt-1.5 text-sm font-bold text-ink">{product.stock > 0 ? `${product.stock} tersisa` : "Habis"}</p>
              <p className="text-[11px] text-muted">Stok terkini</p>
            </div>
            <div className="rounded-2xl border border-line bg-surface p-3">
              <Gift className="mx-auto size-5 text-primary" />
              <p className="mt-1.5 text-sm font-bold text-ink">+5 poin / porsi</p>
              <p className="text-[11px] text-muted">Diberikan saat pesanan selesai</p>
            </div>
            <div className="rounded-2xl border border-line bg-surface p-3">
              <ShieldCheck className="mx-auto size-5 text-primary" />
              <p className="mt-1.5 text-sm font-bold text-ink">Bayar aman</p>
              <p className="text-[11px] text-muted">Saldo / transfer manual</p>
            </div>
          </div>
        </div>

        {/* Info & pembelian */}
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge>{product.categoryName}</Badge>
            {product.storeIsGo ? <Badge variant="dark"><BadgeCheck /> Mitra Go</Badge> : product.storeIsPlus ? <Badge variant="dark"><BadgeCheck /> Mitra Plus</Badge> : <Badge variant="outline">Mitra Reguler</Badge>}
            {product.soldCount > 0 ? <span className="text-xs text-muted">{formatNumber(product.soldCount)} porsi terjual</span> : null}
          </div>
          <h1 className="mt-3 font-display text-3xl font-extrabold leading-tight tracking-tight text-ink sm:text-4xl">{product.name}</h1>
          <p className="mt-3 font-display text-3xl font-extrabold tracking-tight text-primary">{formatRupiah(product.price)}</p>
          <p className="mt-4 whitespace-pre-line text-[15px] leading-relaxed text-muted">{product.description || "Belum ada deskripsi produk."}</p>

          <div className="mt-6 rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)]">
            <AddToCart product={product} />
            <div className="mt-4 flex items-start gap-2 border-t border-line pt-4 text-xs leading-relaxed text-muted">
              <Truck className="mt-0.5 size-4 shrink-0 text-primary" />
              <span>
                Pengiriman dilakukan mitra ke alamat Anda atau sesuai kesepakatan. Pembayaran transfer manual diverifikasi mitra; batas pembayaran 30 menit sebelum pesanan dibatalkan otomatis.
              </span>
            </div>
          </div>

          {/* Kartu toko */}
          <div className="mt-5 rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)]">
            <div className="flex items-start gap-3">
              <img src={product.storePhoto || "/images/placeholder-food.svg"} alt="" className="size-14 shrink-0 rounded-2xl border border-line object-cover" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <Store className="size-4 shrink-0 text-primary" />
                  {hasPage ? (
                    <Link href={`/stores/${product.mitraId}`} className="truncate font-display font-bold text-ink hover:text-primary hover:underline">{product.storeName}</Link>
                  ) : (
                    <span className="truncate font-display font-bold text-ink">{product.storeName}</span>
                  )}
                </div>
                <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted">{product.storeDesc}</p>
                <p className="mt-2 flex items-center gap-1 text-xs text-muted"><MapPin className="size-3.5 shrink-0" /> {product.storeLocation}</p>
                {mitra ? (
                  <p className="mt-1 flex items-center gap-1 text-xs text-muted">
                    <Clock className="size-3.5 shrink-0" /> {product.storeIsClosed ? "Sedang tutup" : "Sedang buka"} · {mitra.openTime}–{mitra.closeTime} WIB
                  </p>
                ) : null}
              </div>
            </div>
            {hasPage ? (
              <Button asChild variant="outline" size="sm" className="mt-4 w-full">
                <Link href={`/stores/${product.mitraId}`}>Kunjungi Halaman Toko</Link>
              </Button>
            ) : (
              <p className="mt-3 rounded-xl bg-background px-3 py-2 text-[11px] leading-relaxed text-muted">
                Mitra ini belum berlangganan Plus/Go, jadi belum memiliki halaman toko eksklusif. Produknya tetap dapat dibeli melalui katalog.
              </p>
            )}
            {product.storeLat != null && product.storeLon != null ? (
              <div className="mt-4">
                <StoreMap lat={product.storeLat} lon={product.storeLon} height={170} zoom={14} />
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {related.length > 0 ? (
        <section className="mt-14">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-primary">Mungkin Anda suka</p>
              <h2 className="mt-1 font-display text-2xl font-extrabold text-ink">Produk terkait</h2>
            </div>
            <Link href="/explore" className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
              Semua produk <ArrowLeft className="hidden" /> <ChevronRight className="size-4" />
            </Link>
          </div>
          <ProductGrid products={related} className="mt-5" />
        </section>
      ) : null}
    </div>
  );
}
