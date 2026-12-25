import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  ClipboardList,
  Crown,
  Megaphone,
  Package,
  Plus,
  ShoppingBag,
  Store,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StatCard, AreaChart, EmptyState } from "@/components/shared/charts";
import { OrderStatusBadge } from "@/components/shared/status-badge";
import { PageHeading } from "@/components/dashboard/dashboard-shell";
import { requireRole } from "@/lib/auth/session";
import { findUserById } from "@/services/auth.service";
import { getMitraAnalytics, getMitraOverview } from "@/services/mitra.service";
import { listOrdersForMitra } from "@/services/order.service";
import { ORDER_STATUSES, ORDER_STATUS_LABEL, type OrderStatus } from "@/constants/status";
import { formatDateTime, formatNumber, formatRupiah } from "@/lib/format";

export const metadata: Metadata = { title: "Dashboard Mitra" };

export default async function MitraDashboardPage() {
  const sessionUser = await requireRole(["mitra"], "/mitra");
  const user = findUserById(sessionUser.id);
  if (!user) return null;

  const overview = getMitraOverview(user);
  const analytics = getMitraAnalytics(user.id, 7);
  const recentOrders = listOrdersForMitra(user.id, 5);
  const planLabel = overview.plan === "go" ? "TerasUsaha Go" : overview.plan === "plus" ? "TerasUsaha Plus" : "Reguler";
  const activeStatuses: OrderStatus[] = ["menunggu_verifikasi", "diproses", "siap"];

  return (
    <div>
      <PageHeading
        title={`Halo, ${user.name.split(" ")[0]}!`}
        description={`Ringkasan performa ${user.storeName ?? "toko"} Anda hari ini.`}
        actions={
          <>
            <Badge variant={overview.plan === "reguler" ? "muted" : "default"}>
              <Crown className="size-3" /> {planLabel}
            </Badge>
            <Badge variant={user.isClosed ? "danger" : "default"}>{user.isClosed ? "Toko Tutup" : "Toko Buka"}</Badge>
          </>
        }
      />

      {user.isClosed ? (
        <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-800 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 size-5 shrink-0" />
            <span>Toko Anda sedang <strong>TUTUP</strong>. Pelanggan belum dapat membuat pesanan baru sampai Anda membukanya kembali.</span>
          </p>
          <Button asChild size="sm" variant="outline" className="shrink-0 border-red-200 bg-white">
            <Link href="/mitra/store">Buka Toko</Link>
          </Button>
        </div>
      ) : null}

      {overview.plan === "reguler" ? (
        <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-start gap-2.5">
            <Crown className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <span>Paket Reguler belum memiliki halaman toko eksklusif dan slot banner. Upgrade ke Plus atau Go untuk menjangkau lebih banyak pembeli.</span>
          </p>
          <Button asChild size="sm" variant="accent" className="shrink-0">
            <Link href="/mitra/membership">Lihat Paket</Link>
          </Button>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Omzet (Pesanan Selesai)"
          value={formatRupiah(overview.revenue)}
          hint={`${overview.completedOrders} pesanan selesai · biaya admin ${formatRupiah(overview.adminFee)}`}
          icon={<TrendingUp />}
        />
        <StatCard
          label="Pesanan Aktif"
          value={overview.activeOrders}
          hint={`${overview.statusCounts.menunggu_verifikasi ?? 0} menunggu verifikasi · ${overview.statusCounts.diproses ?? 0} diproses · ${overview.statusCounts.siap ?? 0} siap`}
          icon={<ClipboardList />}
          tone="sky"
        />
        <StatCard
          label="Produk Aktif"
          value={`${overview.activeProductCount}/${overview.productCount}`}
          hint={`${overview.lowStock.length} produk perlu restok · ${overview.highlightedCount}/${overview.bannerSlots} slot promosi terpakai`}
          icon={<Package />}
          tone="amber"
        />
        <StatCard
          label="Poin Mitra"
          value={`${formatNumber(user.points)} poin`}
          hint={`Saldo dompet ${formatRupiah(user.balance)}`}
          icon={<Wallet />}
          tone="violet"
        />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.5fr_1fr] lg:items-start">
        <div className="space-y-5">
          <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 font-display font-bold text-ink">
                  <BarChart3 className="size-4 text-primary" /> Omzet 7 Hari Terakhir
                </h2>
                <p className="mt-0.5 text-xs text-muted">Berdasarkan pesanan berstatus Selesai.</p>
              </div>
              <Button asChild variant="ghost" size="sm">
                <Link href="/mitra/analytics">
                  Analitik lengkap <ArrowRight className="size-3.5" />
                </Link>
              </Button>
            </div>
            <div className="mt-4">
              <AreaChart data={analytics.daily.map((d) => ({ label: d.label, value: d.revenue }))} />
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-4 text-sm sm:grid-cols-4">
              <div>
                <dt className="text-xs text-muted">Porsi terjual</dt>
                <dd className="mt-0.5 font-display text-lg font-extrabold text-ink">{formatNumber(analytics.portions)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Pesanan selesai</dt>
                <dd className="mt-0.5 font-display text-lg font-extrabold text-ink">{formatNumber(analytics.orderCount)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Rata-rata / pesanan</dt>
                <dd className="mt-0.5 font-display text-lg font-extrabold text-ink">{formatRupiah(analytics.aov)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Estimasi bersih</dt>
                <dd className="mt-0.5 font-display text-lg font-extrabold text-primary">{formatRupiah(analytics.net)}</dd>
              </div>
            </dl>
            <p className="mt-3 text-[11px] leading-relaxed text-muted">
              Biaya admin bersifat pelaporan (tidak dipotong otomatis dari saldo). Estimasi bersih = omzet − biaya admin.
            </p>
          </section>

          <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)]">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-display font-bold text-ink">
                <ShoppingBag className="size-4 text-primary" /> Pesanan Terbaru
              </h2>
              <Button asChild variant="ghost" size="sm">
                <Link href="/mitra/orders">
                  Semua pesanan <ArrowRight className="size-3.5" />
                </Link>
              </Button>
            </div>
            {recentOrders.length === 0 ? (
              <div className="mt-4">
                <EmptyState title="Belum ada pesanan masuk" description="Pastikan toko buka dan produk Anda tersedia dengan stok cukup." />
              </div>
            ) : (
              <ul className="mt-3 divide-y divide-line">
                {recentOrders.map((order) => (
                  <li key={order.id} className="flex items-center gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink">
                        {order.orderNumber} <span className="font-normal text-muted">· {order.userName}</span>
                      </p>
                      <p className="mt-0.5 text-xs text-muted">
                        {formatDateTime(order.createdAt)} · {order.items.reduce((s, i) => s + i.qty, 0)} porsi
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-sm font-bold text-ink">{formatRupiah(order.totalPrice)}</p>
                      <OrderStatusBadge status={order.status} className="mt-1" />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="space-y-5">
          <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)]">
            <h2 className="font-display font-bold text-ink">Status Pesanan</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {activeStatuses.map((status) => (
                <li key={status} className="flex items-center justify-between gap-2">
                  <span className="text-muted">{ORDER_STATUS_LABEL[status]}</span>
                  <span className="rounded-lg bg-background px-2 py-0.5 text-xs font-bold text-ink">{overview.statusCounts[status] ?? 0}</span>
                </li>
              ))}
              {ORDER_STATUSES.filter((s) => !activeStatuses.includes(s) && s !== "menunggu_pembayaran").map((status) => (
                <li key={status} className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-muted">{ORDER_STATUS_LABEL[status]}</span>
                  <span className="font-semibold text-muted">{overview.statusCounts[status] ?? 0}</span>
                </li>
              ))}
            </ul>
            <Button asChild variant="outline" size="sm" className="mt-4 w-full">
              <Link href="/mitra/orders?status=menunggu_verifikasi">Verifikasi Pembayaran Masuk</Link>
            </Button>
          </section>

          <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)]">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display font-bold text-ink">Stok Menipis</h2>
              <Badge variant="outline">≤ 5 porsi</Badge>
            </div>
            {overview.lowStock.length === 0 ? (
              <p className="mt-3 text-sm text-muted">Semua produk berstok aman. 👍</p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {overview.lowStock.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-2 text-sm">
                    <span className="min-w-0 truncate font-medium text-ink">{p.name}</span>
                    <span className={`shrink-0 rounded-lg px-2 py-0.5 text-xs font-bold ${p.stock === 0 ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800"}`}>
                      {p.stock === 0 ? "Habis" : `${p.stock} porsi`}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <Button asChild variant="outline" size="sm" className="mt-4 w-full">
              <Link href="/mitra/products">Kelola Produk</Link>
            </Button>
          </section>

          <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)]">
            <h2 className="font-display font-bold text-ink">Aksi Cepat</h2>
            <div className="mt-3 grid gap-2">
              <Button asChild variant="secondary" size="sm" className="justify-start">
                <Link href="/mitra/products?new=1">
                  <Plus className="size-3.5" /> Tambah Produk Baru
                </Link>
              </Button>
              <Button asChild variant="outline" size="sm" className="justify-start">
                <Link href="/mitra/promotions">
                  <Megaphone className="size-3.5" /> Atur Promosi &amp; Slot
                </Link>
              </Button>
              <Button asChild variant="outline" size="sm" className="justify-start">
                <Link href="/mitra/store">
                  <Store className="size-3.5" /> Pengaturan Toko
                </Link>
              </Button>
              {overview.plan !== "reguler" && user.storeName ? (
                <Button asChild variant="outline" size="sm" className="justify-start">
                  <Link href={`/stores/${user.id}`}>
                    <Store className="size-3.5" /> Lihat Halaman Toko Publik
                  </Link>
                </Button>
              ) : null}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
