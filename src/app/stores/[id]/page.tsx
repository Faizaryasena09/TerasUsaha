import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BadgeCheck, Clock, MapPin, MessageCircle, Package, Phone } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StoreMap } from "@/components/maps";
import { getStoreById, isStorePageVisible, listProducts } from "@/services/catalog.service";
import { toWhatsAppNumber } from "@/lib/format";
import { StoreProducts } from "./store-products";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const store = getStoreById(id);
  return { title: store ? store.name : "Toko tidak ditemukan", description: store?.description };
}

export default async function StoreDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const store = getStoreById(id);
  if (!store || !isStorePageVisible(store)) notFound();
  const products = listProducts({ storeId: store.id, limit: 60, sort: "populer" }).items;
  const wa = toWhatsAppNumber(store.phone);

  return (
    <div>
      <div className="relative h-56 overflow-hidden bg-primary-soft sm:h-72 lg:h-80">
        <img src={store.cover || store.photo || "/images/placeholder-food.svg"} alt={`Sampul ${store.name}`} className="size-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink/70 via-ink/20 to-transparent" />
        <div className="container-page absolute inset-x-0 bottom-4 flex items-center justify-between gap-3">
          <Badge className="border-white/20 bg-white/90 text-primary-dark backdrop-blur"><BadgeCheck /> Mitra {store.plan === "go" ? "TerasUsaha Go" : "TerasUsaha Plus"}</Badge>
          <span className="rounded-full bg-ink/60 px-3 py-1 text-xs font-medium text-white backdrop-blur">{store.openTime}–{store.closeTime} WIB</span>
        </div>
      </div>

      <div className="container-page -mt-10 relative">
        <div className="rounded-3xl border border-line bg-surface p-5 shadow-[var(--shadow-lift)] sm:p-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
            <img src={store.photo || "/images/placeholder-food.svg"} alt="" className="size-20 shrink-0 rounded-2xl border-4 border-surface object-cover shadow-sm ring-1 ring-line sm:size-24" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">{store.name}</h1>
                {store.isClosed ? <Badge variant="danger">Sedang Tutup</Badge> : <Badge className="border-emerald-200 bg-emerald-50 text-emerald-700">Sedang Buka</Badge>}
              </div>
              <p className="mt-1 text-sm text-muted">oleh {store.ownerName}</p>
              <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted">{store.description || "Usaha lokal yang tumbuh bersama TerasUsaha."}</p>
              <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted">
                <span className="inline-flex items-center gap-1.5"><MapPin className="size-4 text-primary" /> {store.address}</span>
                <span className="inline-flex items-center gap-1.5"><Clock className="size-4 text-primary" /> {store.openTime}–{store.closeTime} WIB</span>
                <span className="inline-flex items-center gap-1.5"><Package className="size-4 text-primary" /> {store.productCount} produk</span>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2 sm:flex-col">
              {wa ? (
                <Button asChild variant="secondary">
                  <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer"><MessageCircle className="size-4" /> WhatsApp</a>
                </Button>
              ) : null}
              <Button asChild variant="outline">
                <a href={`tel:${store.phone}`}><Phone className="size-4" /> Telepon</a>
              </Button>
            </div>
          </div>

          {store.isClosed ? (
            <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              Toko sedang tutup. Anda dapat melihat-lihat produk, tetapi pemesanan baru belum dapat dilakukan sampai toko dibuka kembali.
            </div>
          ) : null}
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_340px]">
          <section className="min-w-0">
            <div className="mb-4 flex items-end justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-primary">Etalase</p>
                <h2 className="mt-1 font-display text-2xl font-extrabold text-ink">Produk {store.name}</h2>
              </div>
            </div>
            <StoreProducts products={products} />
          </section>

          <aside className="space-y-5">
            <div className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)]">
              <h3 className="font-display font-bold text-ink">Lokasi toko</h3>
              <div className="mt-3">
                <StoreMap lat={store.lat} lon={store.lon} height={220} zoom={15} label={store.name} />
              </div>
              <p className="mt-3 text-xs leading-relaxed text-muted">{store.address}</p>
              {store.lat != null && store.lon != null ? (
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${store.lat},${store.lon}`}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-block text-xs font-semibold text-primary hover:underline"
                >
                  Petunjuk arah di Google Maps →
                </a>
              ) : null}
            </div>
            <div className="rounded-2xl border border-primary/15 bg-primary-soft p-5">
              <h3 className="font-display font-bold text-ink">Belanja dengan tenang</h3>
              <ul className="mt-3 space-y-2 text-xs leading-relaxed text-muted">
                <li>• Stok berkurang otomatis setelah pesanan dibuat.</li>
                <li>• Pembayaran saldo langsung diproses; transfer diverifikasi mitra.</li>
                <li>• Pesanan transfer yang belum dibayar dibatalkan otomatis setelah 30 menit.</li>
                <li>• Poin +5/porsi untuk pembeli dan +10/porsi untuk mitra saat pesanan selesai.</li>
              </ul>
            </div>
          </aside>
        </div>

        <div className="mt-10">
          <Button asChild variant="ghost"><Link href="/stores"><ArrowLeft className="size-4" /> Kembali ke direktori toko</Link></Button>
        </div>
      </div>
    </div>
  );
}
