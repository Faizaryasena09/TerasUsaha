import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  BadgeCheck,
  ChevronRight,
  Gift,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  Store,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ProductGrid } from "@/components/shared/product-card";
import { CategoryIcon } from "@/components/shared/category-icon";
import { getHomeData } from "@/services/catalog.service";
import { formatNumber } from "@/lib/format";
import { SITE } from "@/config/site";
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
  const mainBanner = data.banners[0];
  const sideBanners = data.banners.slice(1, 3);

  return (
    <div>
      {/* HERO */}
      <section className="relative overflow-hidden border-b border-line bg-gradient-to-br from-primary-soft via-background to-amber-50/60">
        <div className="pointer-events-none absolute -left-24 top-10 size-72 rounded-full bg-primary-light/60 blur-3xl" />
        <div className="pointer-events-none absolute -right-20 bottom-0 size-80 rounded-full bg-amber-200/40 blur-3xl" />
        <div className="container-page relative grid items-center gap-12 py-12 lg:grid-cols-[1.05fr_0.95fr] lg:py-20">
          <div>
            <Badge className="mb-5 border-primary/15 bg-white/80 px-3 py-1 text-primary-dark shadow-sm">
              <Sparkles className="size-3.5 text-accent" /> Marketplace & Pengelola Usaha UMKM
            </Badge>
            <h1 className="font-display text-4xl font-extrabold leading-[1.08] tracking-tight text-ink sm:text-5xl lg:text-[3.4rem]">
              Temukan Produk Lokal,{" "}
              <span className="relative inline-block text-primary">
                Dukung Usaha Sekitar.
                <svg className="absolute -bottom-2 left-0 h-3 w-full text-accent" viewBox="0 0 300 12" preserveAspectRatio="none" aria-hidden="true">
                  <path d="M2 9 C 70 2, 160 2, 298 7" stroke="currentColor" strokeWidth="5" strokeLinecap="round" fill="none" />
                </svg>
              </span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
              Dari warung tetangga hingga produk UMKM pilihan. Semua lebih mudah ditemukan di satu tempat.
            </p>

            <form action="/explore" className="mt-7 flex max-w-xl flex-col gap-2 rounded-2xl border border-line bg-surface p-2 shadow-[var(--shadow-soft)] sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
                <input
                  name="q"
                  aria-label="Cari produk atau toko"
                  placeholder="Cari nasi goreng, kopi susu, sayur segar…"
                  className="h-11 w-full rounded-xl bg-transparent pl-10 pr-3 text-sm outline-none placeholder:text-muted/70"
                />
              </div>
              <Button type="submit" size="lg" className="h-11 rounded-xl px-5">
                Cari Produk <ArrowRight className="size-4" />
              </Button>
            </form>

            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild size="lg" variant="accent">
                <Link href="/explore">Jelajahi Produk</Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="bg-white/80">
                <Link href="/register?role=mitra"><Store className="size-4" /> Daftarkan Usaha</Link>
              </Button>
            </div>

            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">
              <span className="inline-flex items-center gap-1.5"><Wallet className="size-4 text-primary" /> Bayar dengan saldo atau transfer</span>
              <span className="inline-flex items-center gap-1.5"><Gift className="size-4 text-primary" /> Kumpulkan poin tiap porsi</span>
              <span className="inline-flex items-center gap-1.5"><BadgeCheck className="size-4 text-primary" /> {formatNumber(data.totalProducts)}+ produk aktif</span>
            </div>
          </div>

          {/* Kolase visual */}
          <div className="relative mx-auto hidden w-full max-w-md lg:block">
            <div className="absolute inset-x-6 top-8 h-[88%] rotate-[-3deg] rounded-[2rem] bg-primary-light/70" />
            <div className="relative grid grid-cols-2 gap-4">
              {heroProducts[0] ? (
                <Link href={`/products/${heroProducts[0].id}`} className="col-span-2 overflow-hidden rounded-3xl border border-line bg-surface shadow-[var(--shadow-lift)] transition hover:-translate-y-1">
                  <div className="relative aspect-[16/9] overflow-hidden">
                    <img src={heroProducts[0].imageUrl || "/images/placeholder-food.svg"} alt={heroProducts[0].name} className="size-full object-cover" />
                    <Badge className="absolute left-3 top-3 bg-accent text-ink"><TrendingUp /> Promo Hari Ini</Badge>
                  </div>
                  <div className="flex items-center justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <p className="truncate font-display font-bold text-ink">{heroProducts[0].name}</p>
                      <p className="truncate text-xs text-muted">{heroProducts[0].storeName} · {heroProducts[0].categoryName}</p>
                    </div>
                    <span className="shrink-0 rounded-xl bg-primary-light px-2.5 py-1.5 text-sm font-bold text-primary-dark">
                      Rp {formatNumber(heroProducts[0].price)}
                    </span>
                  </div>
                </Link>
              ) : null}
              {heroProducts.slice(1, 3).map((p) => (
                <Link key={p.id} href={`/products/${p.id}`} className="overflow-hidden rounded-3xl border border-line bg-surface shadow-[var(--shadow-soft)] transition hover:-translate-y-1">
                  <div className="aspect-[4/3] overflow-hidden">
                    <img src={p.imageUrl || "/images/placeholder-food.svg"} alt={p.name} className="size-full object-cover" />
                  </div>
                  <div className="p-3">
                    <p className="truncate text-sm font-bold text-ink">{p.name}</p>
                    <p className="mt-0.5 text-xs font-semibold text-primary">Rp {formatNumber(p.price)}</p>
                  </div>
                </Link>
              ))}
            </div>
            <div className="absolute -bottom-5 -left-6 flex items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 shadow-[var(--shadow-lift)]">
              <span className="grid size-10 place-items-center rounded-xl bg-primary text-white"><MapPin className="size-5" /></span>
              <div>
                <p className="text-xs font-bold text-ink">Usaha di sekitarmu</p>
                <p className="text-[11px] text-muted">Temukan toko mitra Plus & Go</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* KATEGORI */}
      <section className="container-page pt-10">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-primary">Kategori</p>
            <h2 className="mt-1 font-display text-2xl font-extrabold text-ink">Mau cari apa hari ini?</h2>
          </div>
          <Link href="/explore" className="hidden items-center gap-1 text-sm font-semibold text-primary hover:underline sm:flex">
            Lihat semua <ChevronRight className="size-4" />
          </Link>
        </div>
        <div className="no-scrollbar mt-5 flex gap-3 overflow-x-auto pb-2 sm:grid sm:grid-cols-3 sm:overflow-visible lg:grid-cols-5">
          {data.categories.map((cat) => (
            <Link
              key={cat.id}
              href={`/explore?category=${cat.slug}`}
              className="group flex min-w-[150px] flex-col gap-3 rounded-2xl border border-line bg-surface p-4 shadow-[var(--shadow-soft)] transition hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-[var(--shadow-lift)]"
            >
              <span className="grid size-11 place-items-center rounded-xl bg-primary-light text-primary-dark transition group-hover:bg-primary group-hover:text-white">
                <CategoryIcon name={cat.icon} className="size-5" />
              </span>
              <span>
                <span className="block font-display text-sm font-bold text-ink">{cat.name}</span>
                <span className="mt-0.5 block text-xs text-muted">{cat.productCount} produk</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* BANNER */}
      {mainBanner ? (
        <section className="container-page mt-10">
          <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
            <Link href={mainBanner.linkUrl || "/explore"} className="group relative flex min-h-[260px] flex-col justify-end overflow-hidden rounded-3xl border border-line bg-ink p-6 text-white shadow-[var(--shadow-lift)] sm:p-8">
              <img src={mainBanner.imageUrl} alt={mainBanner.title} className="absolute inset-0 size-full object-cover opacity-55 transition duration-700 group-hover:scale-105" />
              <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/65 to-ink/10" />
              <div className="relative max-w-xl">
                <Badge className="mb-3 border-white/20 bg-white/15 text-white backdrop-blur"><Sparkles /> Sorotan TerasUsaha</Badge>
                <h3 className="font-display text-2xl font-extrabold leading-tight sm:text-3xl">{mainBanner.title}</h3>
                <p className="mt-2 text-sm text-white/85 sm:text-base">{mainBanner.subtitle}</p>
                <span className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-primary-dark">
                  Selengkapnya <ArrowRight className="size-4" />
                </span>
              </div>
            </Link>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
              {sideBanners.map((b) => (
                <Link key={b.id} href={b.linkUrl || "/explore"} className="group relative flex min-h-[122px] items-end overflow-hidden rounded-3xl border border-line bg-primary-soft p-5 shadow-[var(--shadow-soft)]">
                  <img src={b.imageUrl} alt={b.title} className="absolute inset-0 size-full object-cover opacity-40 transition duration-500 group-hover:scale-105" />
                  <div className="absolute inset-0 bg-gradient-to-r from-white/95 via-white/75 to-white/10" />
                  <div className="relative max-w-[85%]">
                    <p className="font-display text-base font-extrabold leading-snug text-ink">{b.title}</p>
                    <p className="mt-1 line-clamp-2 text-xs text-muted">{b.subtitle}</p>
                  </div>
                </Link>
              ))}
              {sideBanners.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-line bg-surface p-5 text-sm text-muted">
                  Slot banner mitra tersedia. Mitra Plus & Go dapat mempromosikan produk unggulannya di sini.
                </div>
              ) : null}
            </div>
          </div>
        </section>
      ) : null}

      {/* PRODUK PROMO */}
      <section className="container-page mt-14">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-primary">Pilihan Mitra</p>
            <h2 className="mt-1 font-display text-2xl font-extrabold text-ink sm:text-3xl">Lagi promo di Teras</h2>
            <p className="mt-1 text-sm text-muted">Produk unggulan dari mitra Plus & Go yang sedang aktif berlangganan.</p>
          </div>
          <Button asChild variant="outline"><Link href="/explore?highlighted=1">Lihat semua promo <ArrowRight className="size-4" /></Link></Button>
        </div>
        <ProductGrid products={featured} className="mt-6" />
      </section>

      {/* TOKO PLUS/GO */}
      {data.stores.length > 0 ? (
        <section className="container-page mt-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-primary">Direktori Mitra</p>
              <h2 className="mt-1 font-display text-2xl font-extrabold text-ink sm:text-3xl">Toko yang sedang tumbuh</h2>
              <p className="mt-1 text-sm text-muted">Halaman toko eksklusif untuk mitra dengan langganan Plus atau Go aktif.</p>
            </div>
            <Button asChild variant="outline"><Link href="/stores">Semua toko <ArrowRight className="size-4" /></Link></Button>
          </div>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {data.stores.slice(0, 3).map((store) => (
              <Link key={store.id} href={`/stores/${store.id}`} className="group overflow-hidden rounded-3xl border border-line bg-surface shadow-[var(--shadow-soft)] transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)]">
                <div className="relative aspect-[16/9] overflow-hidden bg-primary-soft">
                  <img src={store.cover || store.photo || "/images/placeholder-food.svg"} alt={store.name} className="size-full object-cover transition duration-500 group-hover:scale-105" />
                  <div className="absolute left-3 top-3 flex gap-1.5">
                    <Badge variant="dark"><BadgeCheck /> {store.plan === "go" ? "Go" : "Plus"}</Badge>
                    {store.isClosed ? <Badge variant="danger">Tutup</Badge> : <Badge className="border-emerald-200 bg-white/95 text-emerald-700">Buka</Badge>}
                  </div>
                </div>
                <div className="flex items-start gap-3 p-4">
                  <img src={store.photo || "/images/placeholder-food.svg"} alt="" className="size-12 shrink-0 rounded-xl border-2 border-white object-cover shadow-sm ring-1 ring-line" />
                  <div className="min-w-0">
                    <h3 className="truncate font-display font-bold text-ink group-hover:text-primary">{store.name}</h3>
                    <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted"><MapPin className="size-3.5 shrink-0" /> {store.address}</p>
                    <p className="mt-1.5 text-xs font-medium text-primary">{store.productCount} produk · {store.openTime}–{store.closeTime}</p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {/* PRODUK POPULER */}
      <section className="container-page mt-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-primary">Paling Dicari</p>
            <h2 className="mt-1 font-display text-2xl font-extrabold text-ink sm:text-3xl">Favorit pelanggan sekitar</h2>
          </div>
          <Button asChild variant="outline"><Link href="/explore?sort=populer">Jelajahi semua <ArrowRight className="size-4" /></Link></Button>
        </div>
        <ProductGrid products={data.popular} className="mt-6" />
      </section>

      {/* CTA MITRA */}
      <section className="container-page mt-20">
        <div className="relative overflow-hidden rounded-[2rem] bg-primary-dark px-6 py-10 text-white sm:px-10 lg:px-14">
          <div className="pointer-events-none absolute -right-16 -top-20 size-72 rounded-full bg-primary/60 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-24 left-1/3 size-72 rounded-full bg-accent/20 blur-3xl" />
          <div className="relative grid items-center gap-8 lg:grid-cols-[1.15fr_0.85fr]">
            <div>
              <Badge className="border-white/20 bg-white/10 text-amber-200">Untuk Pemilik Usaha</Badge>
              <h2 className="mt-4 font-display text-3xl font-extrabold leading-tight sm:text-4xl">
                Punya usaha? Punya teras untuk tumbuh di sini.
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-emerald-50/85 sm:text-base">
                Kelola produk, pesanan, dan pelanggan dari satu dashboard. Mulai gratis sebagai mitra Reguler, lalu upgrade ke Plus atau Go saat usaha siap melaju.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Button asChild size="lg" variant="accent"><Link href="/register?role=mitra">Daftarkan Usaha Gratis <ArrowRight className="size-4" /></Link></Button>
                <Button asChild size="lg" variant="outline" className="border-white/25 bg-transparent text-white hover:bg-white/10 hover:text-white">
                  <Link href="/mitra/membership">Lihat Paket Plus & Go</Link>
                </Button>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                { icon: Store, title: "Halaman toko eksklusif", desc: "Tampil di direktori untuk mitra Plus/Go." },
                { icon: ShieldCheck, title: "Stok & pesanan rapi", desc: "Stok berkurang otomatis, anti dobel pesan." },
                { icon: TrendingUp, title: "Analitik penjualan", desc: "Omzet, porsi terjual, dan biaya admin transparan." },
                { icon: Sparkles, title: "AI Koki", desc: "Bantu pelanggan menemukan menu & ide resep." },
              ].map((f) => (
                <div key={f.title} className="rounded-2xl border border-white/10 bg-white/[0.07] p-4 backdrop-blur">
                  <f.icon className="size-5 text-amber-300" />
                  <p className="mt-2.5 text-sm font-bold">{f.title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-emerald-50/75">{f.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
        <p className="mt-4 text-center text-xs text-muted">{SITE.tagline} — {SITE.name}</p>
      </section>
    </div>
  );
}

export const metadata = {
  title: "Temukan Produk Lokal, Dukung Usaha Sekitar",
};
