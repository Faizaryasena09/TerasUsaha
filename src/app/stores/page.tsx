import Link from "next/link";
import { BadgeCheck, Clock, MapPin, Store } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getStoreViews } from "@/services/catalog.service";
import { BUSINESS } from "@/config/business";
import { formatRupiah } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata = { title: "Toko Mitra" };

export default async function StoresPage() {
  const stores = getStoreViews({ includeAll: false });
  return (
    <div>
      <section className="border-b border-line bg-background">
        <div className="container-page py-10 sm:py-14">
          <p className="eyebrow">Direktori Mitra</p>
          <h1 className="mt-3 font-display text-3xl font-extrabold tracking-[-0.03em] text-ink sm:text-[2.75rem]">Toko Mitra TerasUsaha</h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted sm:text-base">
            Kenali usaha lokal di sekitarmu. Halaman toko di direktori ini tersedia untuk mitra dengan langganan Plus atau Go yang masih aktif.
          </p>
        </div>
      </section>

      <section className="container-page py-10">
        {stores.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line bg-surface p-12 text-center">
            <Store className="mx-auto size-9 text-muted" aria-hidden="true" />
            <h2 className="mt-4 font-display text-xl font-bold text-ink">Belum ada toko mitra aktif</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">
              Mitra Reguler tetap dapat berjualan lewat katalog produk. Halaman toko eksklusif akan tampil di sini setelah mitra berlangganan Plus atau Go.
            </p>
            <Button asChild className="mt-5"><Link href="/explore">Jelajahi Produk</Link></Button>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {stores.map((store) => (
              <article key={store.id} className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-surface transition-colors hover:border-primary/40">
                <Link href={`/${store.slug}`} className="relative block aspect-[16/9] overflow-hidden bg-primary-soft">
                  <img src={store.cover || store.photo || "/images/placeholder-food.svg"} alt={store.name} className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
                  <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                    <Badge variant="dark"><BadgeCheck aria-hidden="true" /> {store.plan === "go" ? "TerasGo" : "TerasPlus"}</Badge>
                    {store.isClosed ? <Badge variant="danger">Tutup</Badge> : <Badge className="border-emerald-200 bg-white text-emerald-700">Buka</Badge>}
                  </div>
                </Link>
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-start gap-3">
                    <img src={store.photo || "/images/placeholder-food.svg"} alt="" className="-mt-10 size-16 shrink-0 rounded-xl border-4 border-surface object-cover ring-1 ring-line" />
                    <div className="min-w-0 pt-0.5">
                      <Link href={`/${store.slug}`}>
                        <h2 className="truncate font-display text-lg font-extrabold tracking-tight text-ink transition-colors group-hover:text-primary">{store.name}</h2>
                      </Link>
                      <p className="truncate text-xs text-muted">oleh {store.ownerName}</p>
                    </div>
                  </div>
                  <p className="mt-3 line-clamp-2 flex-1 text-sm leading-relaxed text-muted">{store.description || "Usaha lokal yang tumbuh bersama TerasUsaha."}</p>
                  <div className="mt-4 space-y-1.5 text-xs text-muted">
                    <p className="flex items-start gap-1.5"><MapPin className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" /> <span className="line-clamp-1">{store.address}</span></p>
                    <p className="flex items-center gap-1.5"><Clock className="size-3.5 text-primary" aria-hidden="true" /> {store.openTime}-{store.closeTime} WIB · {store.productCount} produk</p>
                  </div>
                  <Button asChild className="mt-4 w-full" variant="outline">
                    <Link href={`/${store.slug}`}>Kunjungi Toko</Link>
                  </Button>
                </div>
              </article>
            ))}
          </div>
        )}

        <div className="mt-10 flex flex-col items-center justify-between gap-4 rounded-2xl border border-line bg-primary-soft p-6 text-center sm:flex-row sm:text-left">
          <div>
            <h3 className="font-display text-lg font-extrabold tracking-tight text-ink">Punya usaha dan ingin punya halaman toko?</h3>
            <p className="mt-1 text-sm text-muted">Daftar sebagai mitra lalu pilih paket TerasPlus ({formatRupiah(BUSINESS.plans.plus.price)}/{BUSINESS.plans.plus.durationDays} hari) atau Go ({formatRupiah(BUSINESS.plans.go.price)}/{BUSINESS.plans.go.durationDays} hari).</p>
          </div>
          <Button asChild className="shrink-0"><Link href="/register?role=mitra">Daftarkan Usaha</Link></Button>
        </div>
      </section>
    </div>
  );
}
