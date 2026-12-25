"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  Banknote,
  Check,
  CheckCircle2,
  Download,
  ImageIcon,
  Loader2,
  MapPin,
  MessageCircle,
  PackageCheck,
  Search,
  Truck,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { OrderStatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/charts";
import { PageHeading } from "@/components/dashboard/dashboard-shell";
import { transitionOrderAction } from "@/actions/order.actions";
import { ORDER_STATUS_LABEL, PAYMENT_METHOD_LABEL, type OrderStatus } from "@/constants/status";
import { POINT_RULES } from "@/config/business";
import { formatDateTime, formatRupiah, toWhatsAppNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { OrderWithItems } from "@/types/models";

const STATUS_FILTERS: { key: string; label: string }[] = [
  { key: "semua", label: "Semua" },
  { key: "menunggu_verifikasi", label: "Perlu Verifikasi" },
  { key: "diproses", label: "Diproses" },
  { key: "siap", label: "Siap" },
  { key: "selesai", label: "Selesai" },
  { key: "menunggu_pembayaran", label: "Belum Dibayar" },
  { key: "dibatalkan", label: "Dibatalkan" },
  { key: "ditolak", label: "Ditolak" },
];

export function OrdersManager({
  orders,
  counts,
  initialStatus,
}: {
  orders: OrderWithItems[];
  counts: Record<string, number>;
  initialStatus: string;
}) {
  const router = useRouter();
  const [filter, setFilter] = useState(initialStatus);
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<OrderWithItems | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectError, setRejectError] = useState("");

  const totalAll = Object.values(counts).reduce((s, n) => s + n, 0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter((o) => {
      if (filter !== "semua" && o.status !== filter) return false;
      if (q) {
        const hay = `${o.orderNumber} ${o.userName} ${o.userPhone} ${o.items.map((i) => i.name).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, filter, query]);

  const exportHref =
    filter !== "semua" ? `/api/orders/export?scope=mitra&status=${encodeURIComponent(filter)}` : "/api/orders/export?scope=mitra";

  async function move(order: OrderWithItems, toStatus: OrderStatus, note?: string) {
    setBusyId(order.id);
    try {
      const res = await transitionOrderAction({ orderId: order.id, toStatus, note: note ?? null });
      if (!res.ok) {
        toast.error(res.error ?? "Status pesanan gagal diubah.");
        return false;
      }
      toast.success(res.message ?? "Status pesanan diperbarui.");
      router.refresh();
      return true;
    } catch {
      toast.error("Tidak dapat terhubung ke server. Coba lagi.");
      return false;
    } finally {
      setBusyId(null);
    }
  }

  async function confirmReject() {
    if (!rejectTarget) return;
    if (rejectReason.trim().length < 3) {
      setRejectError("Tuliskan alasan penolakan minimal 3 karakter.");
      return;
    }
    setRejectError("");
    const ok = await move(rejectTarget, "ditolak", rejectReason.trim());
    if (ok) {
      setRejectTarget(null);
      setRejectReason("");
    }
  }

  return (
    <div>
      <PageHeading
        title="Pesanan Masuk"
        description="Verifikasi pembayaran transfer, proses pesanan, dan selesaikan pesanan pelanggan Anda."
        actions={
          <Button asChild variant="outline" size="sm">
            <a href={exportHref} download>
              <Download className="size-3.5" /> Ekspor CSV
            </a>
          </Button>
        }
      />

      <div className="mb-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="tablist" aria-label="Filter status pesanan">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              role="tab"
              aria-selected={filter === f.key}
              onClick={() => setFilter(f.key)}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
                filter === f.key ? "border-primary bg-primary text-white" : "border-line bg-surface text-muted hover:border-primary/30 hover:text-primary-dark",
              )}
            >
              {f.label}
              <span className={cn("rounded-full px-1.5 text-[10px] leading-4", filter === f.key ? "bg-white/20" : "bg-primary-soft text-primary-dark")}>
                {f.key === "semua" ? totalAll : (counts[f.key] ?? 0)}
              </span>
            </button>
          ))}
        </div>
        <div className="relative w-full xl:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari no. pesanan, pembeli, produk…" className="pl-9" aria-label="Cari pesanan" />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={orders.length === 0 ? "Belum ada pesanan masuk" : "Tidak ada pesanan pada filter ini"}
          description={
            orders.length === 0
              ? "Pesanan pelanggan akan muncul di sini. Pastikan toko Anda buka dan produk tersedia."
              : "Coba pilih filter status lain atau ubah kata kunci pencarian."
          }
        />
      ) : (
        <ul className="space-y-4">
          {filtered.map((order) => {
            const portions = order.items.reduce((s, i) => s + i.qty, 0);
            const busy = busyId === order.id;
            const canVerify = order.status === "menunggu_verifikasi";
            const canReady = order.status === "diproses";
            const canComplete = order.status === "siap";
            const rejectable = order.status === "menunggu_verifikasi" || order.status === "diproses";
            const waitingBuyer = order.status === "menunggu_pembayaran";
            return (
              <li key={order.id} className="overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-soft)]">
                {/* Header */}
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line bg-background/50 px-4 py-3.5 sm:px-5">
                  <div className="min-w-0">
                    <p className="font-display font-bold text-ink">
                      {order.orderNumber} <span className="font-sans text-sm font-normal text-muted">· {order.userName}</span>
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      {formatDateTime(order.createdAt)} · {portions} porsi · {PAYMENT_METHOD_LABEL[order.paymentMethod]}
                    </p>
                  </div>
                  <OrderStatusBadge status={order.status} />
                </div>

                <div className="grid gap-4 px-4 py-4 sm:px-5 lg:grid-cols-[1.3fr_1fr]">
                  {/* Item & total */}
                  <div>
                    <ul className="divide-y divide-line rounded-xl border border-line">
                      {order.items.map((item) => (
                        <li key={item.id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
                          <span className="min-w-0 truncate text-ink">
                            {item.name} <span className="text-muted">× {item.qty}</span>
                          </span>
                          <span className="shrink-0 font-semibold text-ink">{formatRupiah(item.price * item.qty)}</span>
                        </li>
                      ))}
                    </ul>
                    <dl className="mt-3 space-y-1.5 text-sm">
                      <div className="flex justify-between">
                        <dt className="text-muted">Subtotal</dt>
                        <dd className="font-semibold">{formatRupiah(order.subtotal)}</dd>
                      </div>
                      {order.discount > 0 ? (
                        <div className="flex justify-between">
                          <dt className="text-muted">Diskon poin pembeli ({order.pointsUsed} poin)</dt>
                          <dd className="font-semibold text-primary">− {formatRupiah(order.discount)}</dd>
                        </div>
                      ) : null}
                      <div className="flex justify-between border-t border-line pt-2 text-base">
                        <dt className="font-bold text-ink">Total Diterima</dt>
                        <dd className="font-display text-xl font-extrabold text-primary">{formatRupiah(order.totalPrice)}</dd>
                      </div>
                    </dl>
                  </div>

                  {/* Info pembeli & pembayaran */}
                  <div className="space-y-3 text-sm">
                    <div className="rounded-xl bg-background p-3.5">
                      <p className="flex items-start gap-2 text-xs leading-relaxed text-muted">
                        <MapPin className="mt-0.5 size-3.5 shrink-0 text-primary" />
                        <span>
                          <strong className="block text-ink">{order.userName} · {order.userPhone || "-"}</strong>
                          {order.deliveryAddress || "-"}
                        </span>
                      </p>
                      {order.note ? <p className="mt-2 border-t border-line pt-2 text-xs leading-relaxed text-muted">Catatan: <span className="text-ink">{order.note}</span></p> : null}
                      {order.userPhone ? (
                        <a
                          href={`https://wa.me/${toWhatsAppNumber(order.userPhone)}?text=${encodeURIComponent(`Halo ${order.userName}, terkait pesanan ${order.orderNumber} di ${order.storeName}.`)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100"
                        >
                          <MessageCircle className="size-3.5" /> Chat pembeli
                        </a>
                      ) : null}
                    </div>

                    {order.paymentMethod === "transfer" ? (
                      order.paymentProofUrl ? (
                        <a href={order.paymentProofUrl} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-xl border border-line bg-background p-2.5 transition hover:border-primary/30">
                          <img src={order.paymentProofUrl} alt="Bukti pembayaran" className="size-16 rounded-lg object-cover" />
                          <span>
                            <span className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                              <ImageIcon className="size-3.5 text-primary" /> Lihat bukti pembayaran
                            </span>
                            <span className="mt-0.5 block text-[11px] text-muted">Klik untuk membuka ukuran penuh, lalu cocokkan nominal.</span>
                          </span>
                        </a>
                      ) : (
                        <p className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900">
                          <Banknote className="mt-0.5 size-3.5 shrink-0" /> Pembeli belum mengunggah bukti transfer. Pesanan otomatis dibatalkan bila lewat batas waktu pembayaran.
                        </p>
                      )
                    ) : (
                      <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs leading-relaxed text-emerald-900">
                        Dibayar dengan <strong>Saldo TerasUsaha</strong> — dana sudah terpotong dari pembeli, tidak perlu verifikasi bukti transfer.
                      </p>
                    )}

                    {waitingBuyer ? (
                      <p className="text-xs leading-relaxed text-muted">Menunggu pembeli menyelesaikan pembayaran transfer. Anda belum perlu memproses pesanan ini.</p>
                    ) : null}
                    {order.status === "selesai" ? (
                      <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                        <CheckCircle2 className="size-3.5" /> Selesai {formatDateTime(order.completedAt)} · Anda mendapat +{portions * POINT_RULES.perPortionMitra} poin
                      </p>
                    ) : null}
                    {order.status === "ditolak" || order.status === "dibatalkan" ? (
                      <p className="text-xs leading-relaxed text-muted">
                        {ORDER_STATUS_LABEL[order.status]} {formatDateTime(order.cancelledAt)}. Stok produk sudah dikembalikan otomatis.
                      </p>
                    ) : null}

                    {/* Aksi */}
                    {canVerify || canReady || canComplete ? (
                      <div className="flex flex-wrap gap-2 border-t border-line pt-3">
                        {canVerify ? (
                          <Button size="sm" onClick={() => void move(order, "diproses")} disabled={busy}>
                            {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />} Verifikasi &amp; Proses
                          </Button>
                        ) : null}
                        {canReady ? (
                          <Button size="sm" onClick={() => void move(order, "siap")} disabled={busy}>
                            {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Truck className="size-3.5" />} Tandai Siap Diambil / Dikirim
                          </Button>
                        ) : null}
                        {canComplete ? (
                          <Button size="sm" onClick={() => void move(order, "selesai")} disabled={busy}>
                            {busy ? <Loader2 className="size-3.5 animate-spin" /> : <PackageCheck className="size-3.5" />} Selesaikan Pesanan
                          </Button>
                        ) : null}
                        {rejectable ? (
                          <Button
                            size="sm"
                            variant="danger-outline"
                            onClick={() => {
                              setRejectTarget(order);
                              setRejectReason("");
                              setRejectError("");
                            }}
                            disabled={busy}
                          >
                            <XCircle className="size-3.5" /> Tolak
                          </Button>
                        ) : null}
                      </div>
                    ) : null}
                    {canComplete ? (
                      <p className="text-[11px] leading-relaxed text-muted">
                        Menyelesaikan pesanan akan memberi pembeli +{portions * POINT_RULES.perPortionBuyer} poin dan Anda +{portions * POINT_RULES.perPortionMitra} poin, serta mencatat biaya admin sesuai paket aktif.
                      </p>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Dialog tolak */}
      <Dialog open={Boolean(rejectTarget)} onOpenChange={(open) => { if (!open && busyId === null) setRejectTarget(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Tolak pesanan {rejectTarget?.orderNumber}?</DialogTitle>
            <DialogDescription>
              Pesanan yang ditolak akan dibatalkan. Stok dikembalikan, poin pembeli dikembalikan, dan bila pembayaran via saldo sudah terverifikasi, saldo pembeli dikembalikan otomatis.
            </DialogDescription>
          </DialogHeader>
          <div className="px-6 py-5">
            <label htmlFor="reject-reason" className="mb-1.5 block text-sm font-medium text-ink">Alasan penolakan</label>
            <Textarea
              id="reject-reason"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              maxLength={300}
              rows={3}
              placeholder="Contoh: Stok habis mendadak / bukti transfer tidak sesuai."
            />
            {rejectError ? <p className="mt-2 text-xs font-medium text-red-600">{rejectError}</p> : null}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectTarget(null)} disabled={busyId !== null}>
              Batal
            </Button>
            <Button variant="danger" onClick={() => void confirmReject()} disabled={busyId !== null}>
              {busyId !== null ? <Loader2 className="size-4 animate-spin" /> : <XCircle className="size-4" />}
              {busyId !== null ? "Memproses…" : "Tolak Pesanan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
