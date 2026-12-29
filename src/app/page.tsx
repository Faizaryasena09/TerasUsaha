import Link from "next/link";
import { redirect } from "next/navigation";
import { BarChart3, BadgeCheck, ChefHat, ChevronRight, MapPin, Search, ShieldCheck, Store } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ProductGrid } from "@/components/shared/product-card";
import { CategoryIcon } from "@/components/shared/category-icon";
import { getHomeData } from "@/services/catalog.service";
import { formatNumber } from "@/lib/format";
import { googleInternalCallbackUrl } from "@/lib/auth/google";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // Bila GOOGLE_REDIRECT_URI diarahkan ke origin tanpa path (mis. https://domain-anda),
  // Google mengembalikan ?code=...&state=... ke halaman ini. Teruskan ke handler
  // OAuth internal; redirect_uri saat tukar token tetap sama dengan yang dikirim awal.
  const sp = await searchParams;
  if (typeof sp.code === "string" && typeof sp.state === "string") {
    redirect(googleInternalCallbackUrl(sp.code, sp.state));
  }

  const data = getHomeData();
  const featured = data.highlighted.length > 0 ? data.highlighted : data.popular.slice(0, 4);
  const heroProducts = featured.slice(0, 3);
  const mainProduct = heroProducts[0];
  const sideProducts = heroProducts.slice(1, 3);
  const mainBanner = data.banners[0];
  const sideBanners = data.banners.slice(1, 3);

  return (
    <div>
      {/* HERO: editorial, tipografi tegas, tanpa latar dekoratif */}
      <section className="border-b border-line bg-background">
        <div className="container-page grid items-center gap-12 py-12 lg:grid-cols-[1.04fr_0.96fr] lg:gap-16 lg:py-20">
          <div>
            <p className="eyebrow">Marketplace UMKM Lokal</p>
            <h1 className="mt-5 max-w-2xl font-display text-[2.5rem] font-extrabold leading-[1.06] tracking-[-0.03em] text-ink sm:text-5xl lg:text-[3.5rem]">
              Temukan produk lokal, <span className="text-primary">dukung usaha</span> di sekitar Anda.
            </h1>
            <p className="mt-6 max-w-lg text-base leading-relaxed text-muted sm:text-lg">
              Dari warung tetangga hingga produk UMKM pilihan. Belanja langsung dari pelaku usaha sekitar, bayar dengan saldo atau transfer.
            </p>

            <form
              action="/explore"
              className="mt-8 flex max-w-xl flex-col gap-2 rounded-xl border border-line bg-surface p-1.5 sm:flex-row sm:items-center"
            >
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
                <input
                  name="q"
                  aria-label="Cari produk atau toko"
                  placeholder="Cari nasi goreng, kopi susu, sayur segar..."
                  className="h-11 w-full rounded-lg bg-transparent pl-10 pr-3 text-sm text-ink outline-none placeholder:text-muted/75 focus-visible:ring-2 focus-visible:ring-primary/15"
                />
              </div>
              <Button type="submit" size="lg" className="h-11 rounded-lg px-6">
                Cari produk
              </Button>
            </form>

            <div className="mt-6 flex flex-wrap items-center gap-3 text-sm">
              <Button asChild size="lg" className="h-11 rounded-lg px-6">
                <Link href="/jelajah">Masuk Dunia Game</Link>
              </Button>
              <Link href="/explore" className="font-semibold text-primary underline decoration-primary/30 underline-offset-4 transition-colors hover:decoration-primary">
                Jelajahi semua produk
              </Link>
              <Link href="/register?role=mitra" className="font-semibold text-ink underline decoration-line underline-offset-4 transition-colors hover:decoration-primary">
                Daftarkan usaha Anda
              </Link>
            </div>

            <dl className="mt-10 grid max-w-xl grid-cols-3 gap-3 divide-x divide-line border-t border-line pt-5 sm:gap-0">
              <div className="pr-3 sm:pr-4">
                <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Produk aktif</dt>
                <dd className="mt-1 font-display text-xl font-extrabold text-ink">{formatNumber(data.totalProducts)}</dd>
              </div>
              <div className="px-3 sm:px-4">
                <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Pembayaran</dt>
                <dd className="mt-1 text-sm font-semibold leading-6 text-ink sm:leading-7">Saldo &amp; transfer</dd>
              </div>
              <div className="pl-3 sm:pl-4">
                <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Loyalitas</dt>
                <dd className="mt-1 text-sm font-semibold leading-6 text-ink sm:leading-7">Poin tiap porsi</dd>
              </div>
            </dl>
          </div>

          {/* Sorotan produk: satu produk utama + daftar ringkas, menggantikan kolase kartu */}
          {mainProduct ? (
            <div className="w-full">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">Produk unggulan mitra</p>
              <Link
                href={`/products/${mainProduct.id}`}
                className="group mt-3 block overflow-hidden rounded-2xl border border-line bg-surface transition-colors hover:border-primary/35"
              >
                <div className="relative aspect-[16/10] overflow-hidden bg-primary-soft">
                  <img
                    src={mainProduct.imageUrl || "/images/placeholder-food.svg"}
                    alt={mainProduct.name}
                    className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                  <Badge className="absolute left-3 top-3">Promo hari ini</Badge>
                </div>
                <div className="flex items-end justify-between gap-4 p-5">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
                      {mainProduct.categoryName}
                    </p>
                    <h2 className="mt-1.5 truncate font-display text-xl font-extrabold tracking-tight text-ink">
                      {mainProduct.name}
                    </h2>
                    <p className="mt-1 truncate text-sm text-muted">{mainProduct.storeName}</p>
                  </div>
                  <p className="shrink-0 font-display text-xl font-extrabold tracking-tight text-ink">
                    Rp {formatNumber(mainProduct.price)}
                  </p>
                </div>
              </Link>

              {sideProducts.length > 0 ? (
                <div className="mt-4 divide-y divide-line border-y border-line">
                  {sideProducts.map((p) => (
                    <Link key={p.id} href={`/products/${p.id}`} className="group flex items-center gap-4 py-3">
                      <img
                        src={p.imageUrl || "/images/placeholder-food.svg"}
                        alt={p.name}
                        className="size-14 shrink-0 rounded-lg border border-line object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-display text-sm font-bold text-ink transition-colors group-hover:text-primary">{p.name}</p>
                        <p className="mt-0.5 truncate text-xs text-muted">{p.storeName}</p>
                      </div>
                      <p className="shrink-0 text-sm font-semibold text-ink">Rp {formatNumber(p.price)}</p>
                    </Link>
                  ))}
                </div>
              ) : null}

              <p className="mt-4 flex items-center gap-1.5 text-xs text-muted">
                <MapPin className="size-3.5 text-primary" aria-hidden="true" /> Produk dari mitra TerasPlus &amp; TerasGo yang aktif di TerasUsaha.
              </p>
            </div>
          ) : null}
        </div>
      </section>

      {/* KATEGORI */}
      <section className="container-page pt-14">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Kategori</p>
            <h2 className="mt-2 font-display text-2xl font-extrabold text-ink sm:text-3xl">Mau cari apa hari ini?</h2>
          </div>
          <Link href="/explore" className="hidden items-center gap-1 text-sm font-semibold text-primary hover:underline sm:flex">
            Lihat semua kategori <ChevronRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
        <div className="no-scrollbar mt-6 flex gap-3 overflow-x-auto pb-2 sm:grid sm:grid-cols-3 sm:overflow-visible lg:grid-cols-5">
          {data.categories.map((cat) => (
            <Link
              key={cat.id}
              href={`/explore?category=${cat.slug}`}
              className="group flex min-w-[170px] items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3.5 transition-colors hover:border-primary/40 hover:bg-primary-soft"
            >
              <CategoryIcon name={cat.icon} className="size-5 shrink-0 text-primary" />
              <span className="min-w-0">
                <span className="block truncate font-display text-sm font-bold text-ink">{cat.name}</span>
                <span className="mt-0.5 block text-xs text-muted">{cat.productCount} produk</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* BANNER */}
      {mainBanner ? (
        <section className="container-page mt-14">
          <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
            <Link
              href={mainBanner.linkUrl || "/explore"}
              className="group relative flex min-h-[280px] flex-col justify-end overflow-hidden rounded-2xl border border-line bg-ink p-6 text-white sm:p-9"
            >
              <img
                src={mainBanner.imageUrl}
                alt={mainBanner.title}
                className="absolute inset-0 size-full object-cover opacity-55 transition-transform duration-700 group-hover:scale-[1.03]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/60 to-ink/10" />
              <div className="relative max-w-xl">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-amber-200">Sorotan TerasUsaha</p>
                <h3 className="mt-3 font-display text-2xl font-extrabold leading-tight sm:text-3xl">{mainBanner.title}</h3>
                <p className="mt-2.5 text-sm leading-relaxed text-white/85 sm:text-base">{mainBanner.subtitle}</p>
                <span className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-primary-dark">
                  Selengkapnya <ChevronRight className="size-4" aria-hidden="true" />
                </span>
              </div>
            </Link>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
              {sideBanners.map((b) => (
                <Link
                  key={b.id}
                  href={b.linkUrl || "/explore"}
                  className="group relative flex min-h-[132px] items-end overflow-hidden rounded-2xl border border-line bg-primary-soft p-5"
                >
                  <img
                    src={b.imageUrl}
                    alt={b.title}
                    className="absolute inset-0 size-full object-cover opacity-45 transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-white via-white/85 to-white/15" />
                  <div className="relative max-w-[85%]">
                    <p className="font-display text-base font-extrabold leading-snug text-ink">{b.title}</p>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted">{b.subtitle}</p>
                  </div>
                </Link>
              ))}
              {sideBanners.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-line bg-surface p-5 text-sm text-muted">
                  Slot banner mitra tersedia. Mitra TerasPlus &amp; TerasGo dapat mempromosikan produk unggulannya di sini.
                </div>
              ) : null}
            </div>
          </div>
        </section>
      ) : null}

      {/* PRODUK PROMO */}
      <section className="container-page mt-16">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
          <div>
            <p className="eyebrow">Pilihan Mitra</p>
            <h2 className="mt-2 font-display text-2xl font-extrabold text-ink sm:text-3xl">Lagi promo di Teras</h2>
            <p className="mt-1.5 max-w-xl text-sm text-muted">Produk unggulan dari mitra TerasPlus &amp; TerasGo yang sedang aktif berlangganan.</p>
          </div>
          <Button asChild variant="outline"><Link href="/explore?highlighted=1">Lihat semua promo</Link></Button>
        </div>
        <ProductGrid products={featured} className="mt-7" />
      </section>

      {/* TOKO PLUS/GO */}
      {data.stores.length > 0 ? (
        <section className="container-page mt-16">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
            <div>
              <p className="eyebrow">Direktori Mitra</p>
              <h2 className="mt-2 font-display text-2xl font-extrabold text-ink sm:text-3xl">Toko yang sedang tumbuh</h2>
              <p className="mt-1.5 max-w-xl text-sm text-muted">Halaman toko eksklusif untuk mitra dengan langganan Plus atau Go aktif.</p>
            </div>
            <Button asChild variant="outline"><Link href="/stores">Semua toko</Link></Button>
          </div>
          <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {data.stores.slice(0, 3).map((store) => (
              <Link
                key={store.id}
                href={`/${store.slug}`}
                className="group overflow-hidden rounded-2xl border border-line bg-surface transition-colors hover:border-primary/40"
              >
                <div className="relative aspect-[16/9] overflow-hidden bg-primary-soft">
                  <img
                    src={store.cover || store.photo || "/images/placeholder-food.svg"}
                    alt={store.name}
                    className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                  <div className="absolute left-3 top-3 flex gap-1.5">
                    <Badge variant="dark"><BadgeCheck aria-hidden="true" /> {store.plan === "go" ? "Go" : "Plus"}</Badge>
                    {store.isClosed ? <Badge variant="danger">Tutup</Badge> : <Badge className="border-emerald-200 bg-white text-emerald-700">Buka</Badge>}
                  </div>
                </div>
                <div className="p-4">
                  <h3 className="truncate font-display text-base font-bold text-ink transition-colors group-hover:text-primary">{store.name}</h3>
                  <p className="mt-1 flex items-center gap-1 truncate text-xs text-muted">
                    <MapPin className="size-3.5 shrink-0" aria-hidden="true" /> {store.address}
                  </p>
                  <p className="mt-2.5 text-xs font-medium text-primary">
                    {store.productCount} produk · {store.openTime}-{store.closeTime}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {/* PRODUK POPULER */}
      <section className="container-page mt-16">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
          <div>
            <p className="eyebrow">Paling Dicari</p>
            <h2 className="mt-2 font-display text-2xl font-extrabold text-ink sm:text-3xl">Favorit pelanggan sekitar</h2>
          </div>
          <Button asChild variant="outline"><Link href="/explore?sort=populer">Jelajahi semua</Link></Button>
        </div>
        <ProductGrid products={data.popular} className="mt-7" />
      </section>

      {/* CTA MITRA */}
      <section className="container-page mt-20">
        <div className="relative overflow-hidden rounded-3xl bg-primary-dark px-6 py-12 text-white sm:px-10 lg:px-14 lg:py-16">
          <div className="grid items-center gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:gap-14">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-amber-200">Untuk Pemilik Usaha</p>
              <h2 className="mt-4 max-w-xl font-display text-3xl font-extrabold leading-[1.12] tracking-tight sm:text-4xl">
                Punya usaha? Punya teras untuk tumbuh di sini.
              </h2>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-white/80 sm:text-base">
                Kelola produk, pesanan, dan pelanggan dari satu dashboard. Mulai gratis sebagai mitra Reguler, lalu tingkatkan ke Plus atau Go saat usaha siap melaju.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Button asChild size="lg" variant="accent"><Link href="/register?role=mitra">Daftarkan usaha gratis</Link></Button>
                <Button asChild size="lg" variant="outline" className="border-white/30 bg-transparent text-white hover:border-white hover:bg-white/10 hover:text-white">
                  <Link href="/mitra/membership">Lihat paket TerasPlus &amp; TerasGo</Link>
                </Button>
              </div>
            </div>
            <ul className="divide-y divide-white/15 border-y border-white/15">
              {[
                { icon: Store, title: "Halaman toko eksklusif", desc: "Tampil di direktori untuk mitra TerasPlus/TerasGo." },
                { icon: ShieldCheck, title: "Stok & pesanan rapi", desc: "Stok berkurang otomatis, tidak ada pesanan ganda." },
                { icon: BarChart3, title: "Analitik penjualan", desc: "Omzet, porsi terjual, dan biaya admin transparan." },
                { icon: ChefHat, title: "TerasAI", desc: "Bantu pelanggan menemukan menu dan ide resep." },
              ].map((f) => (
                <li key={f.title} className="flex gap-4 py-4">
                  <f.icon className="mt-0.5 size-5 shrink-0 text-amber-300" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-semibold text-white">{f.title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-white/70">{f.desc}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}

export const metadata = {
  title: "Temukan Produk Lokal, Dukung Usaha Sekitar",
};
