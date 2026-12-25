import type { Metadata } from "next";
import Link from "next/link";
import { BarChart3, ClipboardList, Coins, Info, Package, TrendingUp, Wallet } from "lucide-react";
import { StatCard, AreaChart, EmptyState } from "@/components/shared/charts";
import { PageHeading } from "@/components/dashboard/dashboard-shell";
import { requireRole } from "@/lib/auth/session";
import { getMitraAnalytics } from "@/services/mitra.service";
import { ORDER_STATUSES, ORDER_STATUS_LABEL } from "@/constants/status";
import { formatNumber, formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Analitik Usaha" };

const PERIODS = [
  { days: 7, label: "7 Hari" },
  { days: 30, label: "30 Hari" },
  { days: 90, label: "90 Hari" },
];

export default async function MitraAnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ days?: string }>;
}) {
  const user = await requireRole(["mitra"], "/mitra/analytics");
  const sp = await searchParams;
  const requested = Number(sp.days);
  const days = PERIODS.some((p) => p.days === requested) ? requested : 30;
  const a = getMitraAnalytics(user.id, days);

  const maxQty = Math.max(1, ...a.topProducts.map((p) => p.qty));
  const statusRows = ORDER_STATUSES.map((s) => ({ status: s, count: a.statusCounts[s] ?? 0 })).filter((r) => r.count > 0);
  const totalStatus = statusRows.reduce((s, r) => s + r.count, 0);

  return (
    <div>
      <PageHeading
        title="Analitik Usaha"
        description={`Performa penjualan ${user.storeName ?? "toko Anda"} berdasarkan pesanan berstatus Selesai.`}
        actions={
          <div className="inline-flex items-center gap-1 rounded-xl bg-primary-soft p-1">
            {PERIODS.map((p) => (
              <Link
                key={p.days}
                href={`/mitra/analytics?days=${p.days}`}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                  days === p.days ? "bg-surface text-primary-dark shadow-sm" : "text-muted hover:text-primary-dark",
                )}
              >
                {p.label}
              </Link>
            ))}
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard label={`Omzet ${days} Hari`} value={formatRupiah(a.revenue)} hint={`${a.orderCount} pesanan selesai`} icon={<TrendingUp />} />
        <StatCard label="Estimasi Penghasilan Bersih" value={formatRupiah(a.net)} hint="Omzet dikurangi biaya admin (pelaporan)" icon={<Wallet />} tone="sky" />
        <StatCard
          label="Biaya Admin (Pelaporan)"
          value={formatRupiah(a.adminFee)}
          hint="Tidak dipotong otomatis; acuan pelaporan & pajak"
          icon={<Coins />}
          tone="amber"
        />
        <StatCard label="Porsi Terjual" value={formatNumber(a.portions)} hint="Total kuantitas seluruh item terjual" icon={<Package />} tone="violet" />
        <StatCard label="Rata-rata per Pesanan" value={formatRupiah(a.aov)} hint="Omzet ÷ jumlah pesanan selesai" icon={<BarChart3 />} />
        <StatCard
          label="Pesanan Aktif Saat Ini"
          value={(a.statusCounts.menunggu_verifikasi ?? 0) + (a.statusCounts.diproses ?? 0) + (a.statusCounts.siap ?? 0)}
          hint="Menunggu verifikasi, diproses, dan siap"
          icon={<ClipboardList />}
          tone="rose"
        />
      </div>

      <section className="mt-5 rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)] sm:p-6">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
          <BarChart3 className="size-5 text-primary" /> Tren Omzet Harian
        </h2>
        <p className="mt-0.5 text-xs text-muted">Nilai omzet pesanan selesai per hari (zona waktu Asia/Jakarta).</p>
        <div className="mt-4">
          <AreaChart data={a.daily.map((d) => ({ label: d.label, value: d.revenue }))} height={200} />
        </div>
      </section>

      <div className="mt-5 grid gap-5 lg:grid-cols-2 lg:items-start">
        <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)] sm:p-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
            <Package className="size-5 text-primary" /> Produk Terlaris
          </h2>
          <p className="mt-0.5 text-xs text-muted">Berdasarkan jumlah porsi terjual pada periode ini.</p>
          {a.topProducts.length === 0 ? (
            <div className="mt-4">
              <EmptyState title="Belum ada penjualan selesai" description="Grafik dan peringkat produk akan muncul setelah pesanan pertama selesai." />
            </div>
          ) : (
            <ul className="mt-4 space-y-4">
              {a.topProducts.map((p, idx) => (
                <li key={p.name}>
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="min-w-0 truncate font-semibold text-ink">
                      <span className="mr-1.5 inline-grid size-5 place-items-center rounded-md bg-primary-soft text-[11px] font-bold text-primary-dark">{idx + 1}</span>
                      {p.name}
                    </span>
                    <span className="shrink-0 text-xs text-muted">
                      <strong className="text-ink">{formatNumber(p.qty)}</strong> porsi · {formatRupiah(p.revenue)}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-background">
                    <div className="h-full rounded-full bg-gradient-to-r from-primary to-emerald-500" style={{ width: `${Math.max(6, Math.round((p.qty / maxQty) * 100))}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="space-y-5">
          <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)] sm:p-6">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
              <ClipboardList className="size-5 text-primary" /> Distribusi Status Pesanan
            </h2>
            <p className="mt-0.5 text-xs text-muted">Seluruh pesanan yang pernah masuk ke toko Anda (semua waktu).</p>
            {statusRows.length === 0 ? (
              <p className="mt-4 rounded-xl border border-dashed border-line bg-background px-4 py-6 text-center text-sm text-muted">Belum ada pesanan.</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {statusRows.map((row) => {
                  const pct = totalStatus > 0 ? Math.round((row.count / totalStatus) * 100) : 0;
                  return (
                    <li key={row.status}>
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <span className="text-muted">{ORDER_STATUS_LABEL[row.status]}</span>
                        <span className="font-semibold text-ink">
                          {row.count} <span className="text-xs font-normal text-muted">({pct}%)</span>
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-background">
                        <div className="h-full rounded-full bg-primary/70" style={{ width: `${Math.max(3, pct)}%` }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <p className="flex items-start gap-2 rounded-2xl border border-line bg-primary-soft px-4 py-3 text-xs leading-relaxed text-primary-dark">
            <Info className="mt-0.5 size-4 shrink-0" />
            <span>
              <strong>Catatan:</strong> Omzet dihitung dari total yang dibayar pembeli pada pesanan selesai. Biaya admin dihitung dari porsi × tarif paket aktif saat pesanan diselesaikan dan hanya untuk pelaporan — tidak ada pemotongan saldo otomatis. Data diambil dari transaksi tersimpan, bukan estimasi.
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}
