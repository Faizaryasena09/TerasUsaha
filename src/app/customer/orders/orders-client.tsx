"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CheckCircle2, ChevronRight, Download, Search, ShoppingBag, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { OrderStatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/charts";
import { formatDateTime, formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";
import { POINT_RULES } from "@/config/business";
import type { OrderWithItems } from "@/types/models";

type FilterKey =
  | "semua"
  | "aktif"
  | "menunggu_pembayaran"
  | "menunggu_verifikasi"
  | "diproses"
  | "siap"
  | "selesai"
  | "batal";

const FILTERS: { key: FilterKey; label: string; statuses: string[] | null }[] = [
  { key: "semua", label: "Semua", statuses: null },
  { key: "aktif", label: "Sedang Berjalan", statuses: ["menunggu_pembayaran", "menunggu_verifikasi", "diproses", "siap"] },
  { key: "menunggu_pembayaran", label: "Belum Dibayar", statuses: ["menunggu_pembayaran"] },
  { key: "menunggu_verifikasi", label: "Verifikasi", statuses: ["menunggu_verifikasi"] },
  { key: "diproses", label: "Diproses", statuses: ["diproses"] },
  { key: "siap", label: "Siap", statuses: ["siap"] },
  { key: "selesai", label: "Selesai", statuses: ["selesai"] },
  { key: "batal", label: "Dibatalkan / Ditolak", statuses: ["dibatalkan", "ditolak"] },
];

export function OrdersClient({ orders, justCreated }: { orders: OrderWithItems[]; justCreated: boolean }) {
  const [filter, setFilter] = useState<FilterKey>("semua");
  const [query, setQuery] = useState("");

  const counts = useMemo(() => {
    const map: Record<FilterKey, number> = {
      semua: orders.length,
      aktif: 0,
      menunggu_pembayaran: 0,
      menunggu_verifikasi: 0,
      diproses: 0,
      siap: 0,
      selesai: 0,
      batal: 0,
    };
    for (const o of orders) {
      if (["menunggu_pembayaran", "menunggu_verifikasi", "diproses", "siap"].includes(o.status)) map.aktif += 1;
      if (o.status === "menunggu_pembayaran") map.menunggu_pembayaran += 1;
      if (o.status === "menunggu_verifikasi") map.menunggu_verifikasi += 1;
      if (o.status === "diproses") map.diproses += 1;
      if (o.status === "siap") map.siap += 1;
      if (o.status === "selesai") map.selesai += 1;
      if (o.status === "dibatalkan" || o.status === "ditolak") map.batal += 1;
    }
    return map;
  }, [orders]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const def = FILTERS.find((f) => f.key === filter);
    return orders.filter((o) => {
      if (def?.statuses && !def.statuses.includes(o.status)) return false;
      if (q) {
        const haystack = `${o.orderNumber} ${o.storeName} ${o.items.map((i) => i.name).join(" ")}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [orders, filter, query]);

  return (
    <div>
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">Pesanan Saya</h1>
          <p className="mt-1 text-sm text-muted">Pantau status pesanan, unggah bukti pembayaran, dan lihat riwayat belanja Anda.</p>
        </div>
        <Button asChild variant="outline" size="sm">
          <a href="/api/orders/export" download>
            <Download className="size-3.5" /> Ekspor CSV
          </a>
        </Button>
      </div>

      {justCreated ? (
        <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" />
          <p>Pesanan berhasil dibuat. Buka detail pesanan untuk melihat instruksi pembayaran dan status terbaru.</p>
        </div>
      ) : null}

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="tablist" aria-label="Filter status pesanan">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              role="tab"
              aria-selected={filter === f.key}
              onClick={() => setFilter(f.key)}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
                filter === f.key
                  ? "border-primary bg-primary text-white"
                  : "border-line bg-surface text-muted hover:border-primary/30 hover:text-primary-dark",
              )}
            >
              {f.label}
              <span className={cn("rounded-full px-1.5 text-[10px] leading-4", filter === f.key ? "bg-white/20" : "bg-primary-soft text-primary-dark")}>
                {counts[f.key]}
              </span>
            </button>
          ))}
        </div>
        <div className="relative w-full lg:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari no. pesanan, toko, produk…" className="pl-9" aria-label="Cari pesanan" />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={orders.length === 0 ? "Belum ada pesanan" : "Tidak ada pesanan pada filter ini"}
          description={
            orders.length === 0
              ? "Yuk mulai belanja dari mitra lokal favoritmu. Produk hangat dari teras terdekat menunggumu."
              : "Coba ganti filter status atau kata kunci pencarian."
          }
          action={
            orders.length === 0 ? (
              <Button asChild>
                <Link href="/explore">
                  <ShoppingBag className="size-4" /> Jelajahi Produk
                </Link>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <ul className="space-y-3.5">
          {filtered.map((order) => {
            const portions = order.items.reduce((s, i) => s + i.qty, 0);
            return (
              <li key={order.id}>
                <Link
                  href={`/customer/orders/${order.id}`}
                  className="block rounded-2xl border border-line bg-surface p-4 shadow-[var(--shadow-soft)] transition hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-[var(--shadow-lift)] sm:p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 text-sm font-bold text-ink">
                        <Store className="size-4 shrink-0 text-primary" />
                        <span className="truncate">{order.storeName}</span>
                      </p>
                      <p className="mt-1 text-xs text-muted">
                        {order.orderNumber} · {formatDateTime(order.createdAt)}
                      </p>
                    </div>
                    <OrderStatusBadge status={order.status} />
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {order.items.slice(0, 3).map((item) => (
                      <span key={item.id} className="rounded-lg bg-background px-2.5 py-1 text-xs text-muted">
                        {item.name} <span className="font-semibold text-ink">×{item.qty}</span>
                      </span>
                    ))}
                    {order.items.length > 3 ? (
                      <span className="rounded-lg bg-background px-2.5 py-1 text-xs text-muted">+{order.items.length - 3} produk lain</span>
                    ) : null}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                    <span className="text-xs text-muted">
                      {portions} porsi · {order.paymentMethod === "saldo" ? "Saldo TerasUsaha" : "Transfer / QRIS Manual"}
                      {order.status === "selesai" && order.pointsAwarded ? ` · +${portions * POINT_RULES.perPortionBuyer} poin` : ""}
                    </span>
                    <span className="flex items-center gap-2">
                      <span className="font-display text-lg font-extrabold text-ink">{formatRupiah(order.totalPrice)}</span>
                      <ChevronRight className="size-4 text-muted" />
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
