"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Banknote,
  CheckCircle2,
  Clock,
  Gift,
  History,
  ImageIcon,
  Info,
  Loader2,
  MapPin,
  MessageCircle,
  QrCode,
  ReceiptText,
  ShieldCheck,
  Store,
  Upload,
  Wallet,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ImageUpload } from "@/components/shared/image-upload";
import { OrderStatusBadge } from "@/components/shared/status-badge";
import { Countdown } from "@/components/shared/countdown";
import { transitionOrderAction, uploadOrderProofAction } from "@/actions/order.actions";
import { ORDER_STATUS_DESCRIPTION, ORDER_STATUS_LABEL, PAYMENT_METHOD_LABEL, type OrderStatus } from "@/constants/status";
import { POINT_RULES } from "@/config/business";
import { formatDateTime, formatRupiah, toWhatsAppNumber } from "@/lib/format";
import type { OrderWithItems } from "@/types/models";
import type { MitraPaymentInfo } from "@/services/order.service";

function statusLabel(status: string | null): string {
  if (!status) return "-";
  return ORDER_STATUS_LABEL[status as OrderStatus] ?? status;
}

export function OrderDetailClient({
  order,
  isOwner,
  isSellingMitra,
  isAdmin,
  payment,
  justCreated,
}: {
  order: OrderWithItems;
  isOwner: boolean;
  isSellingMitra: boolean;
  isAdmin: boolean;
  payment: MitraPaymentInfo | null;
  justCreated: boolean;
}) {
  const router = useRouter();
  const [proofUrl, setProofUrl] = useState(order.paymentProofUrl ?? "");
  const [syncedProof, setSyncedProof] = useState<string | null>(order.paymentProofUrl ?? null);
  const [uploading, setUploading] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  // Sinkronkan input bukti bila data pesanan dari server berubah (mis. setelah refresh).
  if ((order.paymentProofUrl ?? null) !== syncedProof) {
    setSyncedProof(order.paymentProofUrl ?? null);
    setProofUrl(order.paymentProofUrl ?? "");
  }

  const portions = order.items.reduce((s, i) => s + i.qty, 0);
  const isTransfer = order.paymentMethod === "transfer";
  const awaitingPayment = order.status === "menunggu_pembayaran";
  const awaitingVerification = order.status === "menunggu_verifikasi";
  const canPay = isOwner && isTransfer && (awaitingPayment || awaitingVerification);
  const canCancel = isOwner && (awaitingPayment || awaitingVerification);
  const events = order.events ?? [];
  const buyerPoints = portions * POINT_RULES.perPortionBuyer;

  const destination = [
    payment?.bankAccount ? { icon: Banknote, label: "Transfer Bank", value: payment.bankAccount } : null,
    payment?.danaNumber ? { icon: Wallet, label: "DANA", value: payment.danaNumber } : null,
    payment?.gopayNumber ? { icon: Wallet, label: "GoPay", value: payment.gopayNumber } : null,
  ].filter(Boolean) as { icon: typeof Banknote; label: string; value: string }[];
  const hasDestination = destination.length > 0 || Boolean(payment?.qrisUrl);

  async function submitProof() {
    if (!proofUrl) {
      toast.error("Unggah foto bukti transfer terlebih dahulu.");
      return;
    }
    setUploading(true);
    try {
      const res = await uploadOrderProofAction({ orderId: order.id, proofUrl });
      if (!res.ok) {
        toast.error(res.error ?? "Gagal mengirim bukti pembayaran.");
        return;
      }
      toast.success(res.message ?? "Bukti pembayaran terkirim.");
      router.refresh();
    } catch {
      toast.error("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setUploading(false);
    }
  }

  async function cancelOrder() {
    setCancelling(true);
    try {
      const res = await transitionOrderAction({
        orderId: order.id,
        toStatus: "dibatalkan",
        note: "Dibatalkan oleh pembeli",
      });
      if (!res.ok) {
        toast.error(res.error ?? "Pesanan gagal dibatalkan.");
        return;
      }
      toast.success(res.message ?? "Pesanan dibatalkan.");
      setConfirmOpen(false);
      router.refresh();
    } catch {
      toast.error("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setCancelling(false);
    }
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href="/customer/orders">
            <ArrowLeft className="size-4" /> Semua pesanan
          </Link>
        </Button>
        {isSellingMitra ? (
          <Button asChild variant="outline" size="sm">
            <Link href="/mitra/orders">
              <Store className="size-3.5" /> Kelola di Dashboard Mitra
            </Link>
          </Button>
        ) : null}
        {isAdmin ? (
          <Button asChild variant="outline" size="sm">
            <Link href="/admin/orders">
              <ShieldCheck className="size-3.5" /> Kelola di Dashboard Admin
            </Link>
          </Button>
        ) : null}
      </div>

      {justCreated ? (
        <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" />
          <p>
            Pesanan berhasil dibuat!{" "}
            {isTransfer
              ? `Selesaikan pembayaran sebelum batas waktu, lalu unggah bukti transfer di halaman ini.`
              : "Pembayaran dengan saldo berhasil. Mitra akan segera memproses pesanan Anda."}
          </p>
        </div>
      ) : null}

      {/* Header pesanan */}
      <div className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)] sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted">Nomor Pesanan</p>
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink">{order.orderNumber}</h1>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
              <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                <Store className="size-4 text-primary" /> {order.storeName}
              </span>
              <span>·</span>
              <span>{formatDateTime(order.createdAt)}</span>
            </p>
          </div>
          <OrderStatusBadge status={order.status} className="px-3 py-1 text-xs" />
        </div>
        <p className="mt-4 rounded-xl bg-background px-3.5 py-2.5 text-sm leading-relaxed text-muted">
          {ORDER_STATUS_DESCRIPTION[order.status as OrderStatus]}
          {order.status === "selesai" && order.pointsAwarded ? ` Anda mendapatkan +${buyerPoints} poin dari pesanan ini.` : ""}
        </p>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_380px] lg:items-start">
        <div className="space-y-5">
          {/* Pembayaran transfer */}
          {canPay ? (
            <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)] sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
                    <QrCode className="size-5 text-primary" /> {awaitingPayment ? "Selesaikan Pembayaran" : "Bukti Pembayaran"}
                  </h2>
                  <p className="mt-1 text-sm text-muted">
                    Total yang harus dibayar: <span className="font-display text-lg font-extrabold text-primary">{formatRupiah(order.totalPrice)}</span>
                  </p>
                </div>
                {awaitingPayment && order.expiresAt ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-right">
                    <p className="flex items-center justify-end gap-1 text-[11px] font-semibold text-amber-800">
                      <Clock className="size-3.5" /> Batas pembayaran
                    </p>
                    <Countdown to={order.expiresAt} expiredLabel="Waktu habis" className="font-display text-xl font-extrabold tabular-nums text-amber-900" />
                  </div>
                ) : null}
              </div>

              {awaitingVerification && order.paymentProofUrl ? (
                <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-sm text-sky-900">
                  <Info className="mt-0.5 size-4 shrink-0" />
                  <p>Bukti pembayaran sudah kami terima dan sedang diperiksa mitra. Anda masih dapat mengganti bukti bila ada kekeliruan.</p>
                </div>
              ) : awaitingPayment ? (
                <p className="mt-3 text-sm leading-relaxed text-muted">
                  Transfer tepat sebesar <strong className="text-ink">{formatRupiah(order.totalPrice)}</strong> ke salah satu tujuan pembayaran mitra di bawah ini, lalu unggah foto bukti transfernya.
                </p>
              ) : null}

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-line bg-background p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted">Tujuan Pembayaran Mitra</p>
                  {hasDestination ? (
                    <div className="mt-3 space-y-2.5">
                      {destination.map((d) => {
                        const Icon = d.icon;
                        return (
                          <div key={d.label} className="flex items-start gap-2.5 text-sm">
                            <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-primary-light text-primary-dark">
                              <Icon className="size-4" />
                            </span>
                            <div className="min-w-0">
                              <p className="text-[11px] font-medium text-muted">{d.label}</p>
                              <p className="break-words font-semibold text-ink">{d.value}</p>
                            </div>
                          </div>
                        );
                      })}
                      {payment?.qrisUrl ? (
                        <div className="pt-1">
                          <p className="mb-2 text-[11px] font-medium text-muted">QRIS</p>
                          <img src={payment.qrisUrl} alt="QRIS mitra" className="size-36 rounded-xl border border-line bg-white object-contain p-2" />
                        </div>
                      ) : null}
                    </div>
                  ) : (
                    <p className="mt-2 text-sm text-muted">
                      Mitra belum mengisi data rekening/e-wallet. Silakan hubungi mitra melalui WhatsApp untuk informasi pembayaran.
                    </p>
                  )}
                  {payment?.phone ? (
                    <a
                      href={`https://wa.me/${toWhatsAppNumber(payment.phone)}?text=${encodeURIComponent(`Halo ${order.storeName}, saya ingin konfirmasi pembayaran pesanan ${order.orderNumber}.`)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-4 inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100"
                    >
                      <MessageCircle className="size-4" /> Hubungi mitra via WhatsApp
                    </a>
                  ) : null}
                </div>

                <div className="rounded-2xl border border-line bg-background p-4">
                  <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
                    <Upload className="size-3.5" /> Unggah Bukti Transfer
                  </p>
                  <div className="mt-3">
                    <ImageUpload
                      value={proofUrl}
                      onChange={setProofUrl}
                      folder="proofs"
                      aspect="aspect-[4/3]"
                      label="Pilih foto bukti transfer"
                      hint="Pastikan nominal & tujuan terlihat jelas. JPG/PNG/WebP, dikompresi otomatis."
                    />
                  </div>
                  <Button className="mt-3 w-full" onClick={() => void submitProof()} disabled={uploading || !proofUrl}>
                    {uploading ? <Loader2 className="size-4 animate-spin" /> : <ShieldCheck className="size-4" />}
                    {uploading ? "Mengirim bukti…" : order.paymentProofUrl ? "Ganti Bukti Pembayaran" : "Kirim Bukti Pembayaran"}
                  </Button>
                  <p className="mt-2 text-[11px] leading-relaxed text-muted">
                    Mitra akan memverifikasi pembayaran Anda secara manual. Status berubah menjadi <strong>Diproses</strong> setelah terverifikasi.
                  </p>
                </div>
              </div>
            </section>
          ) : null}

          {/* Item pesanan */}
          <section className="overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-soft)]">
            <div className="flex items-center justify-between gap-2 border-b border-line px-5 py-4">
              <h2 className="flex items-center gap-2 font-display font-bold text-ink">
                <ReceiptText className="size-4 text-primary" /> Rincian Produk
              </h2>
              <Badge variant="outline">{order.items.length} produk · {portions} porsi</Badge>
            </div>
            <ul className="divide-y divide-line px-5">
              {order.items.map((item) => (
                <li key={item.id} className="flex items-center gap-3 py-3.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">{item.name}</p>
                    <p className="mt-0.5 text-xs text-muted">
                      {formatRupiah(item.price)} × {item.qty} porsi
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-bold text-ink">{formatRupiah(item.price * item.qty)}</span>
                </li>
              ))}
            </ul>
            <dl className="space-y-2 border-t border-line bg-background/50 px-5 py-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">Subtotal</dt>
                <dd className="font-semibold text-ink">{formatRupiah(order.subtotal)}</dd>
              </div>
              {order.discount > 0 ? (
                <div className="flex justify-between">
                  <dt className="flex items-center gap-1.5 text-muted">
                    <Gift className="size-3.5 text-primary" /> Diskon poin ({order.pointsUsed} poin)
                  </dt>
                  <dd className="font-semibold text-primary">− {formatRupiah(order.discount)}</dd>
                </div>
              ) : null}
              <div className="flex justify-between border-t border-line pt-2.5 text-base">
                <dt className="font-bold text-ink">Total Bayar</dt>
                <dd className="font-display text-xl font-extrabold text-primary">{formatRupiah(order.totalPrice)}</dd>
              </div>
            </dl>
          </section>

          {/* Riwayat status */}
          <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)] sm:p-6">
            <h2 className="flex items-center gap-2 font-display font-bold text-ink">
              <History className="size-4 text-primary" /> Riwayat Status
            </h2>
            {events.length === 0 ? (
              <p className="mt-3 text-sm text-muted">Belum ada riwayat perubahan status.</p>
            ) : (
              <ol className="mt-4 space-y-0">
                {events.map((event, idx) => (
                  <li key={event.id} className="relative flex gap-3 pb-5 last:pb-0">
                    {idx < events.length - 1 ? (
                      <span className="absolute left-[7px] top-4 h-full w-px bg-line" aria-hidden="true" />
                    ) : null}
                    <span className="relative mt-1.5 size-3.5 shrink-0 rounded-full border-2 border-primary bg-surface" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-ink">
                        {event.note || `${statusLabel(event.fromStatus)} → ${statusLabel(event.toStatus)}`}
                      </p>
                      <p className="mt-0.5 text-xs text-muted">
                        {statusLabel(event.fromStatus)} → {statusLabel(event.toStatus)} · {event.actorName} · {formatDateTime(event.createdAt)}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        {/* Kolom kanan */}
        <aside className="space-y-5 lg:sticky lg:top-24">
          <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)]">
            <h2 className="font-display text-lg font-bold text-ink">Info Pengiriman</h2>
            <dl className="mt-3.5 space-y-3 text-sm">
              <div>
                <dt className="flex items-center gap-1.5 text-xs font-medium text-muted">
                  <MapPin className="size-3.5" /> Alamat Pengiriman
                </dt>
                <dd className="mt-1 font-semibold leading-relaxed text-ink">{order.userName} · {order.userPhone || "-"}</dd>
                <dd className="mt-0.5 leading-relaxed text-muted">{order.deliveryAddress || "-"}</dd>
              </div>
              <div className="border-t border-line pt-3">
                <dt className="text-xs font-medium text-muted">Catatan untuk mitra</dt>
                <dd className="mt-1 leading-relaxed text-ink">{order.note || "Tidak ada catatan."}</dd>
              </div>
              <div className="border-t border-line pt-3">
                <dt className="text-xs font-medium text-muted">Metode Pembayaran</dt>
                <dd className="mt-1 font-semibold text-ink">{PAYMENT_METHOD_LABEL[order.paymentMethod]}</dd>
                {order.paymentVerified === 1 ? (
                  <dd className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="size-3.5" /> Pembayaran terverifikasi {order.paymentVerifiedAt ? `· ${formatDateTime(order.paymentVerifiedAt)}` : ""}
                  </dd>
                ) : null}
              </div>
              {order.paymentProofUrl && !canPay ? (
                <div className="border-t border-line pt-3">
                  <dt className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted">
                    <ImageIcon className="size-3.5" /> Bukti Pembayaran
                  </dt>
                  <a href={order.paymentProofUrl} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl border border-line">
                    <img src={order.paymentProofUrl} alt="Bukti pembayaran" className="h-36 w-full object-cover" />
                  </a>
                </div>
              ) : null}
            </dl>
          </section>

          <section className="rounded-2xl border border-line bg-primary-soft p-5">
            <h2 className="flex items-center gap-2 font-display font-bold text-primary-dark">
              <Gift className="size-4" /> Poin Pesanan Ini
            </h2>
            {order.status === "selesai" && order.pointsAwarded ? (
              <p className="mt-2 text-sm leading-relaxed text-primary-dark">
                Selamat! Anda sudah menerima <strong>+{buyerPoints} poin</strong> dari {portions} porsi. Tukarkan poin di halaman Poin &amp; Reward.
              </p>
            ) : order.status === "dibatalkan" || order.status === "ditolak" ? (
              <p className="mt-2 text-sm leading-relaxed text-primary-dark">Pesanan ini tidak menghasilkan poin.</p>
            ) : (
              <p className="mt-2 text-sm leading-relaxed text-primary-dark">
                Selesaikan pesanan ini untuk mendapatkan <strong>+{buyerPoints} poin</strong> ({POINT_RULES.perPortionBuyer} poin per porsi).
              </p>
            )}
            <Button asChild variant="secondary" size="sm" className="mt-3">
              <Link href="/customer/rewards">Lihat Poin &amp; Reward</Link>
            </Button>
          </section>

          {canCancel ? (
            <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)]">
              <h2 className="flex items-center gap-2 font-display font-bold text-ink">
                <AlertTriangle className="size-4 text-amber-600" /> Batalkan Pesanan
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-muted">
                Pesanan hanya dapat dibatalkan selama belum diverifikasi/diproses mitra. Stok dikembalikan dan poin yang sempat ditukar dikembalikan penuh.
              </p>
              <Button variant="danger-outline" size="sm" className="mt-3 w-full" onClick={() => setConfirmOpen(true)}>
                <XCircle className="size-3.5" /> Batalkan Pesanan
              </Button>
            </section>
          ) : null}

          {!isOwner && !isAdmin && !isSellingMitra ? (
            <p className="rounded-xl border border-line bg-surface px-4 py-3 text-xs text-muted">Anda hanya dapat melihat halaman ini.</p>
          ) : null}
        </aside>
      </div>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Batalkan pesanan {order.orderNumber}?</DialogTitle>
            <DialogDescription>
              Pesanan yang dibatalkan tidak dapat dikembalikan. Stok produk dikembalikan ke mitra dan poin yang ditukarkan dikembalikan ke akun Anda.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)} disabled={cancelling}>
              Kembali
            </Button>
            <Button variant="danger" onClick={() => void cancelOrder()} disabled={cancelling}>
              {cancelling ? <Loader2 className="size-4 animate-spin" /> : <XCircle className="size-4" />}
              {cancelling ? "Membatalkan…" : "Ya, batalkan pesanan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
