import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  ClipboardList,
  Crown,
  History,
  KeyRound,
  Package,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import { StatCard, AreaChart, EmptyState } from "@/components/shared/charts";
import { OrderStatusBadge } from "@/components/shared/status-badge";
import { PageHeading } from "@/components/dashboard/dashboard-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/session";
import { getAdminOverview, listPasswordResetRequests } from "@/services/admin.service";
import { formatDateTime, formatNumber, formatRupiah } from "@/lib/format";

export const metadata: Metadata = { title: "Ringkasan Admin" };

export default async function AdminDashboardPage() {
  await requireRole(["admin"], "/admin");
  const o = getAdminOverview();
  const resetRequests = listPasswordResetRequests().filter((r) => r.status === "menunggu");
  const activeOrders =
    (o.orders.byStatus.menunggu_verifikasi ?? 0) + (o.orders.byStatus.diproses ?? 0) + (o.orders.byStatus.siap ?? 0);

  return (
    <div>
      <PageHeading
        title="Ringkasan Admin"
        description="Pantau seluruh aktivitas marketplace TerasUsaha: pengguna, pesanan, top up, langganan, dan kewajiban saldo."
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link href="/admin/transactions">Transaksi &amp; Top Up</Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/admin/orders">Kelola Pesanan</Link>
            </Button>
          </>
        }
      />

      {(o.topups.pending > 0 || resetRequests.length > 0) && (
        <div className="mb-5 grid gap-3 md:grid-cols-2">
          {o.topups.pending > 0 ? (
            <Link
              href="/admin/transactions?status=menunggu_verifikasi"
              className="flex items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-sm text-amber-900 transition hover:bg-amber-100"
            >
              <span className="flex items-start gap-2.5">
                <Wallet className="mt-0.5 size-5 shrink-0" />
                <span>
                  <strong>{o.topups.pending} top up</strong> menunggu diproses dengan total {formatRupiah(o.topups.pendingAmount)}. Verifikasi sebelum disetujui.
                </span>
              </span>
              <ArrowRight className="size-4 shrink-0" />
            </Link>
          ) : null}
          {resetRequests.length > 0 ? (
            <Link
              href="/admin/users"
              className="flex items-center justify-between gap-3 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3.5 text-sm text-sky-900 transition hover:bg-sky-100"
            >
              <span className="flex items-start gap-2.5">
                <KeyRound className="mt-0.5 size-5 shrink-0" />
                <span>
                  <strong>{resetRequests.length} permintaan reset password</strong> menunggu diproses manual (layanan email belum dikonfigurasi).
                </span>
              </span>
              <ArrowRight className="size-4 shrink-0" />
            </Link>
          ) : null}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Pengguna Aktif"
          value={o.users.customers + o.users.mitras + o.users.admins}
          hint={`${o.users.customers} pelanggan · ${o.users.mitras} mitra · ${o.users.admins} admin · ${o.users.suspended} ditangguhkan`}
          icon={<Users />}
        />
        <StatCard
          label="Total Pesanan"
          value={formatNumber(o.orders.total)}
          hint={`${activeOrders} sedang berjalan · ${o.orders.byStatus.selesai ?? 0} selesai · ${(o.orders.byStatus.dibatalkan ?? 0) + (o.orders.byStatus.ditolak ?? 0)} batal/ditolak`}
          icon={<ClipboardList />}
          tone="sky"
        />
        <StatCard
          label="Omzet Pesanan Selesai"
          value={formatRupiah(o.orders.revenue)}
          hint={`Biaya admin tercatat (pelaporan): ${formatRupiah(o.orders.adminFee)}`}
          icon={<TrendingUp />}
        />
        <StatCard
          label="Top Up Menunggu"
          value={o.topups.pending}
          hint={`Nilai ${formatRupiah(o.topups.pendingAmount)} · disetujui ${formatRupiah(o.topups.approvedAmount)}`}
          icon={<Wallet />}
          tone="amber"
        />
        <StatCard
          label="Langganan Aktif"
          value={o.memberships.active}
          hint={`${o.memberships.plus} Plus · ${o.memberships.go} Go · pendapatan tercatat ${formatRupiah(o.memberships.revenue)}`}
          icon={<Crown />}
          tone="violet"
        />
        <StatCard
          label="Produk"
          value={formatNumber(o.products.total)}
          hint={`${o.products.active} tersedia · ${o.products.highlighted} dipromosikan di banner`}
          icon={<Package />}
          tone="sky"
        />
        <StatCard
          label="Kewajiban Saldo Pengguna"
          value={formatRupiah(o.liabilities.balance)}
          hint="Total saldo yang masih dimiliki seluruh pengguna"
          icon={<Wallet />}
          tone="rose"
        />
        <StatCard
          label="Poin Beredar"
          value={`${formatNumber(o.liabilities.points)} poin`}
          hint={`Setara potensi diskon ${formatRupiah(Math.floor(o.liabilities.points / 300) * 1000)}`}
          icon={<BadgeCheck />}
          tone="amber"
        />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.5fr_1fr] lg:items-start">
        <div className="space-y-5">
          <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)]">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display font-bold text-ink">Omzet 7 Hari Terakhir</h2>
                <p className="mt-0.5 text-xs text-muted">Pesanan selesai berdasarkan tanggal penyelesaian.</p>
              </div>
              <Badge variant="outline">Total {formatRupiah(o.daily.reduce((s, d) => s + d.revenue, 0))}</Badge>
            </div>
            <div className="mt-4">
              <AreaChart data={o.daily.map((d) => ({ label: d.label, value: d.revenue }))} />
            </div>
          </section>

          <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)]">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-display font-bold text-ink">
                <ClipboardList className="size-4 text-primary" /> Pesanan Terbaru
              </h2>
              <Button asChild variant="ghost" size="sm">
                <Link href="/admin/orders">
                  Semua pesanan <ArrowRight className="size-3.5" />
                </Link>
              </Button>
            </div>
            {o.recentOrders.length === 0 ? (
              <div className="mt-4">
                <EmptyState title="Belum ada pesanan" description="Pesanan dari pelanggan akan tampil di sini." />
              </div>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-line text-xs uppercase tracking-wide text-muted">
                      <th className="pb-2.5 pr-4 font-semibold">No. Pesanan</th>
                      <th className="pb-2.5 pr-4 font-semibold">Pembeli &amp; Toko</th>
                      <th className="pb-2.5 pr-4 font-semibold">Total</th>
                      <th className="pb-2.5 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {o.recentOrders.map((order) => (
                      <tr key={order.id}>
                        <td className="py-3 pr-4">
                          <p className="font-semibold text-ink">{order.orderNumber}</p>
                          <p className="mt-0.5 text-xs text-muted">{formatDateTime(order.createdAt)}</p>
                        </td>
                        <td className="py-3 pr-4">
                          <p className="font-medium text-ink">{order.userName}</p>
                          <p className="mt-0.5 text-xs text-muted">{order.storeName}</p>
                        </td>
                        <td className="py-3 pr-4 font-semibold text-ink">{formatRupiah(order.totalPrice)}</td>
                        <td className="py-3">
                          <OrderStatusBadge status={order.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        <aside className="space-y-5">
          <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)]">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-display font-bold text-ink">
                <History className="size-4 text-primary" /> Audit Log Terbaru
              </h2>
              <Button asChild variant="ghost" size="sm">
                <Link href="/admin/settings">Semua</Link>
              </Button>
            </div>
            {o.auditLogs.length === 0 ? (
              <p className="mt-3 text-sm text-muted">Belum ada aktivitas tercatat.</p>
            ) : (
              <ul className="mt-3 space-y-3">
                {o.auditLogs.map((log) => (
                  <li key={log.id} className="border-b border-line pb-3 text-sm last:border-0 last:pb-0">
                    <p className="font-medium leading-snug text-ink">{log.detail || log.action}</p>
                    <p className="mt-0.5 text-[11px] text-muted">
                      {log.actorName} · {formatDateTime(log.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)]">
            <h2 className="font-display font-bold text-ink">Distribusi Status Pesanan</h2>
            <ul className="mt-3 space-y-2.5 text-sm">
              {[
                ["menunggu_pembayaran", "Menunggu Pembayaran"],
                ["menunggu_verifikasi", "Menunggu Verifikasi"],
                ["diproses", "Diproses"],
                ["siap", "Siap Diambil / Dikirim"],
                ["selesai", "Selesai"],
                ["dibatalkan", "Dibatalkan"],
                ["ditolak", "Ditolak"],
              ].map(([key, label]) => (
                <li key={key} className="flex items-center justify-between gap-2">
                  <span className="text-muted">{label}</span>
                  <span className="rounded-lg bg-background px-2 py-0.5 text-xs font-bold text-ink">{o.orders.byStatus[key] ?? 0}</span>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
