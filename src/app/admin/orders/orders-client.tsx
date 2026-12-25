"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Ban,
  Check,
  CheckCircle2,
  Clock,
  Download,
  ImageIcon,
  Loader2,
  MapPin,
  PackageCheck,
  Search,
  Truck,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Textarea } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { OrderStatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/charts";
import { PageHeading } from "@/components/dashboard/dashboard-shell";
import { transitionOrderAction } from "@/actions/order.actions";
import { ORDER_STATUS_LABEL, PAYMENT_METHOD_LABEL, type OrderStatus } from "@/constants/status";
import { formatDateTime, formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";

type AdminOrderRow = {
  id: string;
  orderNumber: string;
  storeName: string;
  userName: string;
  userPhone: string;
  buyerEmail: string;
  deliveryAddress: string;
  subtotal: number;
  discount: number;
  pointsUsed: number;
  totalPrice: number;
  status: OrderStatus;
  paymentMethod: "saldo" | "transfer";
  paymentProofUrl: string | null;
  paymentVerified: number;
  pointsAwarded: number;
  adminFeeTotal: number;
  note: string | null;
  createdAt: string;
  expiresAt: string | null;
  items: { id: string; name: string; price: number; qty: number }[];
};

type PendingAction = { order: AdminOrderRow; toStatus: OrderStatus; needsNote: boolean };

const STATUS_FILTERS: { key: string; label: string }[] = [
  { key: "semua", label: "Semua" },
  { key: "menunggu_pembayaran", label: "Menunggu Pembayaran" },
  { key: "menunggu_verifikasi", label: "Menunggu Verifikasi" },
  { key: "diproses", label: "Diproses" },
  { key: "siap", label: "Siap" },
  { key: "selesai", label: "Selesai" },
  { key: "dibatalkan", label: "Dibatalkan" },
  { key: "ditolak", label: "Ditolak" },
];

function adminTransitions(status: OrderStatus): OrderStatus[] {
  switch (status) {
    case "menunggu_pembayaran":
      return ["dibatalkan"];
    case "menunggu_verifikasi":
      return ["diproses", "ditolak", "dibatalkan"];
    case "diproses":
      return ["siap", "ditolak", "dibatalkan"];
    case "siap":
      return ["selesai", "dibatalkan"];
    default:
      return [];
  }
}

const ACTION_LABEL: Partial<Record<OrderStatus, string>> = {
  diproses: "Verifikasi & Proses",
  siap: "Tandai Siap",
  selesai: "Selesaikan",
  ditolak: "Tolak",
  dibatalkan: "Batalkan",
};

const ACTION_CONFIRM: Partial<Record<OrderStatus, string>> = {
  diproses: "Pesanan akan ditandai sudah dibayar & diverifikasi, lalu masuk proses mitra.",
  siap: "Pesanan akan ditandai siap diambil / dikirim oleh mitra.",
  selesai: "Pesanan diselesaikan. Poin pembeli & mitra diberikan satu kali, dan biaya admin dicatat sesuai paket mitra.",
  ditolak: "Pesanan ditolak. Stok dikembalikan, poin pembeli dikembalikan, dan saldo (bila sudah terpotong) di-refund otomatis. Wajib menuliskan alasan.",
  dibatalkan: "Pesanan dibatalkan. Stok dikembalikan, poin pembeli dikembalikan, dan saldo (bila sudah terpotong) di-refund otomatis.",
};

export function OrdersAdminClient({
  orders,
  initialStatus,
  initialQuery,
}: {
  orders: AdminOrderRow[];
  initialStatus: string;
  initialQuery: string;
}) {
  const router = useRouter();
  const [q, setQ] = useState(initialQuery);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  function navigate(nextStatus: string, nextQuery: string) {
    const params = new URLSearchParams();
    if (nextStatus && nextStatus !== "semua") params.set("status", nextStatus);
    if (nextQuery.trim()) params.set("q", nextQuery.trim());
    const qs = params.toString();
    router.push(qs ? `/admin/orders?${qs}` : "/admin/orders");
  }

  function applySearch(e: React.FormEvent) {
    e.preventDefault();
    navigate(initialStatus, q);
  }

  const exportParams = new URLSearchParams({ scope: "admin" });
  if (initialStatus !== "semua") exportParams.set("status", initialStatus);
  if (initialQuery) exportParams.set("q", initialQuery);

  function openAction(order: AdminOrderRow, toStatus: OrderStatus) {
    setPending({ order, toStatus, needsNote: toStatus === "ditolak" });
    setReason("");
    setError("");
  }

  async function submit() {
    if (!pending) return;
    if (pending.needsNote && reason.trim().length < 3) {
      setError("Tuliskan alasan penolakan minimal 3 karakter.");
      return;
    }
    setError("");
    setBusyId(pending.order.id);
    try {
      const res = await transitionOrderAction({
        orderId: pending.order.id,
        toStatus: pending.toStatus,
        note: reason.trim() || null,
      });
      if (!res.ok) {
        setError(res.error ?? "Status pesanan gagal diubah.");
        return;
      }
      toast.success(res.message ?? "Status pesanan diperbarui.");
      setPending(null);
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <PageHeading
        title="Kelola Pesanan"
        description="Awasi seluruh pesanan lintas mitra, verifikasi pembayaran, bantu proses pengembalian dana, dan selesaikan sengketa."
        actions={
          <Button asChild variant="outline" size="sm">
            <a href={`/api/orders/export?${exportParams.toString()}`} download>
              <Download className="size-3.5" /> Ekspor CSV
            </a>
          </Button>
        }
      />

      <div className="mb-4 flex flex-col gap-3">
        <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="tablist" aria-label="Filter status pesanan">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              role="tab"
              aria-selected={initialStatus === f.key}
              onClick={() => navigate(f.key, q)}
              className={cn(
                "inline-flex shrink-0 items-center rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
                initialStatus === f.key
                  ? "border-primary bg-primary text-white"
                  : "border-line bg-surface text-muted hover:border-primary/30 hover:text-primary-dark",
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
        <form onSubmit={applySearch} className="flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cari no. pesanan, pembeli, toko, atau produk…"
              className="pl-9"
              aria-label="Cari pesanan"
            />
          </div>
          <div className="flex gap-2">
            <Button type="submit">
              <Search className="size-4" /> Cari
            </Button>
            {initialQuery ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setQ("");
                  navigate(initialStatus, "");
                }}
              >
                Reset
              </Button>
            ) : null}
          </div>
        </form>
      </div>

      {orders.length === 0 ? (
        <EmptyState
          title="Tidak ada pesanan"
          description={initialQuery || initialStatus !== "semua" ? "Tidak ada pesanan yang cocok dengan filter saat ini." : "Pesanan pelanggan dari seluruh mitra akan muncul di sini."}
        />
      ) : (
        <ul className="space-y-4">
          {orders.map((order) => {
            const portions = order.items.reduce((s, i) => s + i.qty, 0);
            const actions = adminTransitions(order.status);
            const busy = busyId === order.id;
            return (
              <li key={order.id} className="overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-soft)]">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line bg-background/50 px-4 py-3.5 sm:px-5">
                  <div className="min-w-0">
                    <p className="font-display font-bold text-ink">
                      {order.orderNumber} <span className="font-sans text-sm font-normal text-muted">· {order.storeName}</span>
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      {formatDateTime(order.createdAt)} · {portions} porsi · {PAYMENT_METHOD_LABEL[order.paymentMethod]}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {order.paymentVerified === 1 ? (
                      <Badge variant="default">
                        <CheckCircle2 className="size-3" /> Terverifikasi
                      </Badge>
                    ) : null}
                    {order.pointsAwarded === 1 ? (
                      <Badge variant="accent">
                        <CheckCircle2 className="size-3" /> Poin diberikan
                      </Badge>
                    ) : null}
                    <OrderStatusBadge status={order.status} />
                  </div>
                </div>

                <div className="grid gap-4 px-4 py-4 sm:px-5 lg:grid-cols-[1.25fr_1fr]">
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
                    <dl className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
                      <div>
                        <dt className="text-[11px] text-muted">Subtotal</dt>
                        <dd className="font-semibold text-ink">{formatRupiah(order.subtotal)}</dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-muted">Diskon poin ({order.pointsUsed} poin)</dt>
                        <dd className="font-semibold text-primary">− {formatRupiah(order.discount)}</dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-muted">Total bayar</dt>
                        <dd className="font-display text-lg font-extrabold text-primary">{formatRupiah(order.totalPrice)}</dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-muted">Biaya admin (catatan)</dt>
                        <dd className="font-semibold text-ink">{formatRupiah(order.adminFeeTotal)}</dd>
                      </div>
                    </dl>
                  </div>

                  <div className="space-y-3 text-sm">
                    <div className="rounded-xl bg-background p-3.5">
                      <p className="flex items-start gap-2 text-xs leading-relaxed text-muted">
                        <MapPin className="mt-0.5 size-3.5 shrink-0 text-primary" />
                        <span>
                          <strong className="block text-ink">
                            {order.userName} · {order.userPhone || "-"}
                          </strong>
                          {order.buyerEmail ? <span className="block">{order.buyerEmail}</span> : null}
                          {order.deliveryAddress || "-"}
                        </span>
                      </p>
                      {order.note ? (
                        <p className="mt-2 border-t border-line pt-2 text-xs leading-relaxed text-muted">
                          Catatan pembeli: <span className="text-ink">{order.note}</span>
                        </p>
                      ) : null}
                    </div>

                    {order.paymentProofUrl ? (
                      <a
                        href={order.paymentProofUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-3 rounded-xl border border-line bg-background p-2.5 transition hover:border-primary/30"
                      >
                        <img src={order.paymentProofUrl} alt="Bukti pembayaran" className="size-16 rounded-lg object-cover" />
                        <span>
                          <span className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                            <ImageIcon className="size-3.5 text-primary" /> Bukti pembayaran transfer
                          </span>
                          <span className="mt-0.5 block text-[11px] text-muted">Klik untuk membuka ukuran penuh.</span>
                        </span>
                      </a>
                    ) : order.paymentMethod === "transfer" ? (
                      <p className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900">
                        <Clock className="mt-0.5 size-3.5 shrink-0" /> Belum ada bukti transfer.
                        {order.expiresAt && order.status === "menunggu_pembayaran" ? ` Batas pembayaran ${formatDateTime(order.expiresAt)}.` : ""}
                      </p>
                    ) : null}

                    {actions.length > 0 ? (
                      <div className="flex flex-wrap gap-2 border-t border-line pt-3">
                        {actions.map((toStatus) => {
                          const isDestructive = toStatus === "ditolak" || toStatus === "dibatalkan";
                          return (
                            <Button
                              key={toStatus}
                              size="sm"
                              variant={isDestructive ? "danger-outline" : "default"}
                              disabled={busy}
                              onClick={() => openAction(order, toStatus)}
                            >
                              {toStatus === "diproses" ? (
                                <Check className="size-3.5" />
                              ) : toStatus === "siap" ? (
                                <Truck className="size-3.5" />
                              ) : toStatus === "selesai" ? (
                                <PackageCheck className="size-3.5" />
                              ) : toStatus === "ditolak" ? (
                                <XCircle className="size-3.5" />
                              ) : (
                                <Ban className="size-3.5" />
                              )}
                              {ACTION_LABEL[toStatus]}
                            </Button>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="border-t border-line pt-3 text-xs text-muted">
                        Pesanan berstatus <strong className="text-ink">{ORDER_STATUS_LABEL[order.status]}</strong> — tidak ada tindakan lanjutan.
                      </p>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Dialog open={Boolean(pending)} onOpenChange={(open) => { if (!open && busyId === null) setPending(null); }}>
        <DialogContent className="max-w-md">
          {pending ? (
            <>
              <DialogHeader>
                <DialogTitle>
                  {ACTION_LABEL[pending.toStatus]} pesanan {pending.order.orderNumber}?
                </DialogTitle>
                <DialogDescription>
                  {ACTION_CONFIRM[pending.toStatus]} Status saat ini: {ORDER_STATUS_LABEL[pending.order.status]}.
                </DialogDescription>
              </DialogHeader>
              <div className="px-6 py-5">
                <label htmlFor="admin-order-note" className="mb-1.5 block text-sm font-medium text-ink">
                  {pending.needsNote ? "Alasan penolakan (wajib)" : "Catatan (opsional)"}
                </label>
                <Textarea
                  id="admin-order-note"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  maxLength={300}
                  rows={3}
                  placeholder={pending.needsNote ? "Contoh: bukti transfer tidak valid / pesanan fiktif." : "Contoh: diverifikasi manual oleh admin."}
                />
                {error ? (
                  <p role="alert" className="mt-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs leading-relaxed text-red-700">
                    {error}
                  </p>
                ) : null}
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setPending(null)} disabled={busyId !== null}>
                  Batal
                </Button>
                <Button
                  variant={pending.needsNote || pending.toStatus === "dibatalkan" ? "danger" : "default"}
                  onClick={() => void submit()}
                  disabled={busyId !== null}
                >
                  {busyId !== null ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
                  {busyId !== null ? "Memproses…" : `Ya, ${ACTION_LABEL[pending.toStatus]}`}
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
