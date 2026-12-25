"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, LocateFixed, Search, SlidersHorizontal, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ProductGrid } from "@/components/shared/product-card";
import { CategoryIcon } from "@/components/shared/category-icon";
import type { Category, ProductView } from "@/types/models";

type Initial = {
  q: string;
  category: string;
  sort: string;
  highlighted: boolean;
  available: boolean;
  minPrice: string;
  maxPrice: string;
  page: number;
};

type ApiResponse = {
  ok: boolean;
  items: ProductView[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  error?: string;
};

const SORT_LABEL: Record<string, string> = {
  terbaru: "Terbaru",
  termurah: "Harga Termurah",
  termahal: "Harga Termahal",
  populer: "Paling Populer",
  terdekat: "Terdekat dari Saya",
};

export function ExploreClient({ categories, initial }: { categories: (Category & { productCount: number })[]; initial: Initial }) {
  const router = useRouter();
  const [q, setQ] = useState(initial.q);
  const [category, setCategory] = useState(initial.category);
  const [sort, setSort] = useState(initial.sort);
  const [highlighted, setHighlighted] = useState(initial.highlighted);
  const [available, setAvailable] = useState(initial.available);
  const [minPrice, setMinPrice] = useState(initial.minPrice);
  const [maxPrice, setMaxPrice] = useState(initial.maxPrice);
  const [page, setPage] = useState(Math.max(1, initial.page));
  const [geo, setGeo] = useState<{ lat: number; lon: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const firstRender = useRef(true);

  const params = useMemo(() => {
    const p = new URLSearchParams();
    if (q.trim()) p.set("q", q.trim());
    if (category) p.set("category", category);
    if (sort !== "terbaru") p.set("sort", sort);
    if (highlighted) p.set("highlighted", "1");
    if (available) p.set("available", "1");
    if (minPrice) p.set("minPrice", minPrice);
    if (maxPrice) p.set("maxPrice", maxPrice);
    if (page > 1) p.set("page", String(page));
    if (sort === "terdekat" && geo) {
      p.set("lat", String(geo.lat));
      p.set("lon", String(geo.lon));
    }
    return p;
  }, [q, category, sort, highlighted, available, minPrice, maxPrice, page, geo]);

  // Sinkronkan URL agar dapat dibagikan / di-refresh.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const timer = setTimeout(() => {
      const qs = params.toString();
      router.replace(qs ? `/explore?${qs}` : "/explore", { scroll: false });
    }, 350);
    return () => clearTimeout(timer);
  }, [params, router]);

  const queryString = useMemo(() => {
    const p = new URLSearchParams(params);
    p.set("limit", "12");
    return p.toString();
  }, [params]);

  const { data, isPending, isFetching, isError, error } = useQuery<ApiResponse>({
    queryKey: ["products", queryString],
    queryFn: async () => {
      const res = await fetch(`/api/products?${queryString}`, { cache: "no-store" });
      const json = (await res.json()) as ApiResponse;
      if (!json.ok) throw new Error(json.error || "Gagal memuat produk.");
      return json;
    },
  });

  function updateFilter(setter: (v: string) => void, value: string) {
    setter(value);
    setPage(1);
  }

  function locateMe() {
    if (!navigator.geolocation) {
      toast.error("Browser tidak mendukung geolokasi. Pilih urutan lain.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeo({ lat: pos.coords.latitude, lon: pos.coords.longitude });
        setSort("terdekat");
        setPage(1);
        setLocating(false);
        toast.success("Lokasi ditemukan. Menampilkan produk terdekat.");
      },
      () => {
        setLocating(false);
        toast.error("Izin lokasi ditolak. Aktifkan izin lokasi untuk mengurutkan berdasarkan jarak.");
      },
      { enableHighAccuracy: false, timeout: 10_000 },
    );
  }

  function resetAll() {
    setQ("");
    setCategory("");
    setSort("terbaru");
    setHighlighted(false);
    setAvailable(false);
    setMinPrice("");
    setMaxPrice("");
    setPage(1);
    setGeo(null);
  }

  const activeCategory = categories.find((c) => c.slug === category);

  return (
    <div>
      <section className="border-b border-line bg-gradient-to-r from-primary-soft to-amber-50/50">
        <div className="container-page py-9 sm:py-12">
          <Badge className="mb-3"><Search /> Katalog Produk</Badge>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">Jelajahi Produk Lokal</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted sm:text-base">
            Temukan makanan, minuman, kue, hingga bahan segar dari mitra UMKM. Gunakan filter untuk menemukan yang paling pas.
          </p>
          <div className="mt-6 flex max-w-2xl gap-2 rounded-2xl border border-line bg-surface p-2 shadow-[var(--shadow-soft)]">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
              <Input
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
                placeholder="Cari produk, toko, atau kategori…"
                className="h-11 border-0 pl-9 shadow-none focus-visible:ring-0"
                aria-label="Cari produk"
              />
            </div>
            {q ? (
              <button type="button" onClick={() => updateFilter(setQ, "")} aria-label="Bersihkan pencarian" className="grid size-11 place-items-center rounded-xl text-muted hover:bg-primary-soft">
                <X className="size-4" />
              </button>
            ) : null}
            <Button size="lg" variant="outline" className="h-11 lg:hidden" onClick={() => setShowFilters((v) => !v)}>
              <SlidersHorizontal className="size-4" /> Filter
            </Button>
          </div>
        </div>
      </section>

      <div className="container-page grid gap-8 py-8 lg:grid-cols-[260px_1fr]">
        {/* Sidebar filter */}
        <aside className={`${showFilters ? "block" : "hidden"} lg:block`}>
          <div className="sticky top-24 space-y-5 rounded-2xl border border-line bg-surface p-4 shadow-[var(--shadow-soft)]">
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">Kategori</p>
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => updateFilter(setCategory, "")}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition ${category === "" ? "bg-primary-light font-semibold text-primary-dark" : "text-ink hover:bg-primary-soft"}`}
                >
                  Semua Kategori <span className="text-xs text-muted">{categories.reduce((s, c) => s + c.productCount, 0)}</span>
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => updateFilter(setCategory, cat.slug)}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm transition ${category === cat.slug ? "bg-primary-light font-semibold text-primary-dark" : "text-ink hover:bg-primary-soft"}`}
                  >
                    <span className="flex min-w-0 items-center gap-2"><CategoryIcon name={cat.icon} className="size-4 shrink-0" /> <span className="truncate">{cat.name}</span></span>
                    <span className="text-xs text-muted">{cat.productCount}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="border-t border-line pt-4">
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">Urutkan</p>
              <Select value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); if (e.target.value === "terdekat" && !geo) locateMe(); }} aria-label="Urutkan produk">
                {Object.entries(SORT_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </Select>
              <Button type="button" variant="secondary" size="sm" className="mt-2 w-full" onClick={locateMe} disabled={locating}>
                <LocateFixed className="size-4" /> {locating ? "Mencari lokasi…" : geo ? "Perbarui lokasi saya" : "Gunakan lokasi saya"}
              </Button>
              {sort === "terdekat" && !geo && !locating ? (
                <p className="mt-1.5 text-[11px] text-amber-700">Izinkan lokasi agar jarak dapat dihitung.</p>
              ) : null}
            </div>

            <div className="border-t border-line pt-4">
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">Rentang Harga</p>
              <div className="flex items-center gap-2">
                <Input inputMode="numeric" placeholder="Min" value={minPrice} onChange={(e) => { setMinPrice(e.target.value.replace(/\D/g, "")); setPage(1); }} aria-label="Harga minimum" />
                <span className="text-muted">–</span>
                <Input inputMode="numeric" placeholder="Maks" value={maxPrice} onChange={(e) => { setMaxPrice(e.target.value.replace(/\D/g, "")); setPage(1); }} aria-label="Harga maksimum" />
              </div>
            </div>

            <div className="space-y-3 border-t border-line pt-4">
              <label className="flex cursor-pointer items-center gap-2.5 text-sm text-ink">
                <Checkbox checked={available} onCheckedChange={(v) => { setAvailable(v === true); setPage(1); }} /> Hanya tersedia
              </label>
              <label className="flex cursor-pointer items-center gap-2.5 text-sm text-ink">
                <Checkbox checked={highlighted} onCheckedChange={(v) => { setHighlighted(v === true); setPage(1); }} /> Sedang promo
              </label>
            </div>

            <Button type="button" variant="ghost" size="sm" className="w-full" onClick={resetAll}>
              Reset semua filter
            </Button>
          </div>
        </aside>

        {/* Hasil */}
        <section className="min-w-0">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-extrabold text-ink">
                {activeCategory ? activeCategory.name : highlighted ? "Produk Sedang Promo" : "Semua Produk"}
              </h2>
              <p className="mt-0.5 text-sm text-muted">
                {isPending ? "Memuat produk…" : `${data?.total ?? 0} produk ditemukan`}
                {q.trim() ? ` untuk "${q.trim()}"` : ""}
                {sort === "terdekat" && geo ? " · diurutkan dari lokasi terdekat" : ""}
              </p>
            </div>
            <div className="hidden sm:block">
              <Select value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); if (e.target.value === "terdekat" && !geo) locateMe(); }} className="w-48" aria-label="Urutkan produk (atas)">
                {Object.entries(SORT_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </Select>
            </div>
          </div>

          {isError ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
              {error instanceof Error ? error.message : "Gagal memuat produk."}
            </div>
          ) : isPending ? (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="space-y-3 rounded-2xl border border-line bg-surface p-3">
                  <Skeleton className="aspect-[4/3] w-full" />
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-4 w-1/2" />
                </div>
              ))}
            </div>
          ) : (
            <>
              <div className={isFetching ? "opacity-60 transition-opacity" : "transition-opacity"}>
                <ProductGrid products={data?.items ?? []} className="lg:grid-cols-3 xl:grid-cols-4" />
              </div>
              {(data?.totalPages ?? 1) > 1 ? (
                <div className="mt-8 flex items-center justify-center gap-2">
                  <Button variant="outline" size="icon" disabled={page <= 1} onClick={() => { setPage((p) => Math.max(1, p - 1)); window.scrollTo({ top: 0, behavior: "smooth" }); }} aria-label="Halaman sebelumnya">
                    <ChevronLeft className="size-4" />
                  </Button>
                  {Array.from({ length: data?.totalPages ?? 1 }).map((_, i) => (
                    <Button key={i} variant={page === i + 1 ? "default" : "outline"} size="icon" onClick={() => { setPage(i + 1); window.scrollTo({ top: 0, behavior: "smooth" }); }} aria-label={`Halaman ${i + 1}`}>
                      {i + 1}
                    </Button>
                  ))}
                  <Button variant="outline" size="icon" disabled={page >= (data?.totalPages ?? 1)} onClick={() => { setPage((p) => Math.min(data?.totalPages ?? 1, p + 1)); window.scrollTo({ top: 0, behavior: "smooth" }); }} aria-label="Halaman berikutnya">
                    <ChevronRight className="size-4" />
                  </Button>
                </div>
              ) : null}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
