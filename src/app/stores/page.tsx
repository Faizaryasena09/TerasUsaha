import Link from "next/link";
import { ArrowRight, BadgeCheck, Clock, MapPin, Store } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getStoreViews } from "@/services/catalog.service";

export const dynamic = "force-dynamic";
export const metadata = { title: "Toko Mitra" };

export default async function StoresPage() {
  const stores = getStoreViews({ includeAll: false });
  return (
    <div>
      <section className="border-b border-line bg-gradient-to-r from-primary-soft to-amber-50/50">
        <div className="container-page py-10 sm:py-14">
          <Badge className="mb-3"><Store /> Direktori Mitra</Badge>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">Toko Mitra TerasUsaha</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted sm:text-base">
            Kenali usaha lokal di sekitarmu. Halaman toko di direktori ini tersedia untuk mitra dengan langganan Plus atau Go yang masih aktif.
          </p>
        </div>
      </section>

      <section className="container-page py-10">
        {stores.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-line bg-surface p-12 text-center">
            <Store className="mx-auto size-10 text-muted" />
            <h2 className="mt-4 font-display text-xl font-bold">Belum ada toko mitra aktif</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted">
              Mitra Reguler tetap dapat berjualan lewat katalog produk. Halaman toko eksklusif akan tampil di sini setelah mitra berlangganan Plus atau Go.
            </p>
            <Button asChild className="mt-5"><Link href="/explore">Jelajahi Produk</Link></Button>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {stores.map((store) => (
              <article key={store.id} className="group flex flex-col overflow-hidden rounded-3xl border border-line bg-surface shadow-[var(--shadow-soft)] transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)]">
                <Link href={`/stores/${store.id}`} className="relative block aspect-[16/9] overflow-hidden bg-primary-soft">
                  <img src={store.cover || store.photo || "/images/placeholder-food.svg"} alt={store.name} className="size-full object-cover transition duration-500 group-hover:scale-105" />
                  <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                    <Badge variant="dark"><BadgeCheck /> {store.plan === "go" ? "TerasUsaha Go" : "TerasUsaha Plus"}</Badge>
                    {store.isClosed ? <Badge variant="danger">Tutup</Badge> : <Badge className="border-emerald-200 bg-white/95 text-emerald-700">Buka</Badge>}
                  </div>
                </Link>
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-start gap-3">
                    <img src={store.photo || "/images/placeholder-food.svg"} alt="" className="-mt-9 size-16 shrink-0 rounded-2xl border-4 border-surface object-cover shadow-sm ring-1 ring-line" />
                    <div className="min-w-0 pt-1">
                      <Link href={`/stores/${store.id}`}>
                        <h2 className="truncate font-display text-lg font-extrabold text-ink group-hover:text-primary">{store.name}</h2>
                      </Link>
                      <p className="truncate text-xs text-muted">oleh {store.ownerName}</p>
                    </div>
                  </div>
                  <p className="mt-3 line-clamp-2 flex-1 text-sm leading-relaxed text-muted">{store.description || "Usaha lokal yang tumbuh bersama TerasUsaha."}</p>
                  <div className="mt-4 space-y-1.5 text-xs text-muted">
                    <p className="flex items-start gap-1.5"><MapPin className="mt-0.5 size-3.5 shrink-0 text-primary" /> <span className="line-clamp-1">{store.address}</span></p>
                    <p className="flex items-center gap-1.5"><Clock className="size-3.5 text-primary" /> {store.openTime}–{store.closeTime} WIB · {store.productCount} produk</p>
                  </div>
                  <Button asChild className="mt-4 w-full" variant="outline">
                    <Link href={`/stores/${store.id}`}>Kunjungi Toko <ArrowRight className="size-4" /></Link>
                  </Button>
                </div>
              </article>
            ))}
          </div>
        )}

        <div className="mt-10 flex flex-col items-center justify-between gap-4 rounded-3xl border border-line bg-primary-soft p-6 text-center sm:flex-row sm:text-left">
          <div>
            <h3 className="font-display text-lg font-extrabold text-ink">Punya usaha dan ingin punya halaman toko?</h3>
            <p className="mt-1 text-sm text-muted">Daftar sebagai mitra lalu pilih paket Plus (Rp15.000/7 hari) atau Go (Rp50.000/30 hari).</p>
          </div>
          <Button asChild><Link href="/register?role=mitra">Daftarkan Usaha</Link></Button>
        </div>
      </section>
    </div>
  );
}
