import type { Metadata } from "next";
import Link from "next/link";
import { Crown, MapPin, MessageCircle, Package, Store, TrendingUp, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/charts";
import { PageHeading } from "@/components/dashboard/dashboard-shell";
import { requireRole } from "@/lib/auth/session";
import { listAdminMitras } from "@/services/admin.service";
import { formatDate, formatRupiah, toWhatsAppNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Kelola Mitra" };

const PLAN_BADGE: Record<string, { label: string; variant: "accent" | "default" | "muted" }> = {
  go: { label: "Go", variant: "accent" },
  plus: { label: "Plus", variant: "default" },
  reguler: { label: "Reguler", variant: "muted" },
};

export default async function AdminMitraPage() {
  await requireRole(["admin"], "/admin/mitra");
  const mitras = listAdminMitras();
  const totals = mitras.reduce(
    (acc, m) => ({
      revenue: acc.revenue + m.revenue,
      adminFee: acc.adminFee + m.adminFee,
      products: acc.products + m.productCount,
      active: acc.active + (m.plan !== "reguler" ? 1 : 0),
    }),
    { revenue: 0, adminFee: 0, products: 0, active: 0 },
  );

  return (
    <div>
      <PageHeading
        title="Kelola Mitra"
        description="Pantau seluruh mitra terdaftar: paket langganan, status toko, jumlah produk, omzet, biaya admin tercatat, dan saldo dompet."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href="/admin/users?role=mitra">Kelola Akun Mitra</Link>
          </Button>
        }
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-line bg-surface p-4 shadow-[var(--shadow-soft)] sm:p-5">
          <p className="flex items-center gap-2 text-xs font-medium text-muted">
            <Store className="size-3.5 text-primary" /> Total Mitra
          </p>
          <p className="mt-1.5 font-display text-2xl font-extrabold text-ink">{mitras.length}</p>
          <p className="mt-1 text-[11px] text-muted">{totals.active} mitra berlangganan Plus/Go aktif</p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-4 shadow-[var(--shadow-soft)] sm:p-5">
          <p className="flex items-center gap-2 text-xs font-medium text-muted">
            <TrendingUp className="size-3.5 text-primary" /> Total Omzet Mitra
          </p>
          <p className="mt-1.5 font-display text-2xl font-extrabold text-ink">{formatRupiah(totals.revenue)}</p>
          <p className="mt-1 text-[11px] text-muted">Dari seluruh pesanan berstatus Selesai</p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-4 shadow-[var(--shadow-soft)] sm:p-5">
          <p className="flex items-center gap-2 text-xs font-medium text-muted">
            <Crown className="size-3.5 text-amber-500" /> Biaya Admin Tercatat
          </p>
          <p className="mt-1.5 font-display text-2xl font-extrabold text-ink">{formatRupiah(totals.adminFee)}</p>
          <p className="mt-1 text-[11px] text-muted">Pelaporan saja — tidak dipotong otomatis</p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-4 shadow-[var(--shadow-soft)] sm:p-5">
          <p className="flex items-center gap-2 text-xs font-medium text-muted">
            <Package className="size-3.5 text-primary" /> Total Produk Mitra
          </p>
          <p className="mt-1.5 font-display text-2xl font-extrabold text-ink">{totals.products}</p>
          <p className="mt-1 text-[11px] text-muted">Produk aktif &amp; nonaktif yang belum dihapus</p>
        </div>
      </div>

      {mitras.length === 0 ? (
        <EmptyState title="Belum ada mitra terdaftar" description="Mitra yang mendaftar melalui halaman pendaftaran akan tampil di sini." />
      ) : (
        <ul className="grid gap-4 xl:grid-cols-2">
          {mitras.map((m) => {
            const plan = PLAN_BADGE[m.plan] ?? PLAN_BADGE.reguler;
            const closed = m.isClosed === 1;
            return (
              <li key={m.id} className="flex flex-col rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)]">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary-light text-primary-dark">
                      <Store className="size-5" />
                    </span>
                    <div className="min-w-0">
                      <h2 className="truncate font-display text-lg font-bold leading-tight text-ink">{m.storeName}</h2>
                      <p className="mt-0.5 truncate text-xs text-muted">
                        {m.name} · {m.email}
                      </p>
                      <p className="mt-1 flex items-start gap-1 text-xs leading-relaxed text-muted">
                        <MapPin className="mt-0.5 size-3 shrink-0 text-primary" />
                        <span className="line-clamp-2">{m.locationText}</span>
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    <Badge variant={plan.variant}>
                      {m.plan !== "reguler" ? <Crown className="size-3" /> : null} {plan.label}
                    </Badge>
                    <Badge variant={closed ? "danger" : "outline"}>{closed ? "Toko Tutup" : "Toko Buka"}</Badge>
                  </div>
                </div>

                <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-background p-3.5 text-sm sm:grid-cols-4">
                  <div>
                    <dt className="text-[11px] text-muted">Produk</dt>
                    <dd className="mt-0.5 font-bold text-ink">{m.productCount}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-muted">Omzet</dt>
                    <dd className="mt-0.5 font-bold text-ink">{formatRupiah(m.revenue)}</dd>
                  </div>
                  <div>
                    <dt className="flex items-center gap-1 text-[11px] text-muted">
                      <Crown className="size-3 text-amber-500" /> Biaya admin
                    </dt>
                    <dd className="mt-0.5 font-bold text-ink">{formatRupiah(m.adminFee)}</dd>
                  </div>
                  <div>
                    <dt className="flex items-center gap-1 text-[11px] text-muted">
                      <Wallet className="size-3 text-primary" /> Saldo
                    </dt>
                    <dd className={cn("mt-0.5 font-bold", m.balance > 0 ? "text-primary-dark" : "text-ink")}>{formatRupiah(m.balance)}</dd>
                  </div>
                </dl>

                <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-line pt-3.5">
                  <span className="text-[11px] text-muted">Bergabung {formatDate(m.createdAt)}</span>
                  <span className="ml-auto flex flex-wrap gap-2">
                    {m.plan !== "reguler" ? (
                      <Button asChild variant="outline" size="sm">
                        <Link href={`/stores/${m.id}`} target="_blank">
                          Halaman Toko
                        </Link>
                      </Button>
                    ) : null}
                    {m.phone ? (
                      <Button asChild variant="outline" size="sm">
                        <a
                          href={`https://wa.me/${toWhatsAppNumber(m.phone)}?text=${encodeURIComponent(`Halo ${m.name}, kami dari Admin TerasUsaha.`)}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <MessageCircle className="size-3.5" /> WhatsApp
                        </a>
                      </Button>
                    ) : null}
                    <Button asChild variant="ghost" size="sm">
                      <Link href={`/admin/users?q=${encodeURIComponent(m.email)}`}>Kelola Akun</Link>
                    </Button>
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
