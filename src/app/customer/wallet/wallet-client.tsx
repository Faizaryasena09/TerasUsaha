"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  Clock,
  Download,
  Gift,
  History,
  ImageIcon,
  Info,
  Loader2,
  Plus,
  QrCode,
  ReceiptText,
  ShieldCheck,
  Upload,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ImageUpload } from "@/components/shared/image-upload";
import { Countdown } from "@/components/shared/countdown";
import { EmptyState } from "@/components/shared/charts";
import { TopupStatusBadge } from "@/components/shared/status-badge";
import { attachTopupProofAction, createTopupAction } from "@/actions/wallet.actions";
import { BUSINESS } from "@/config/business";
import { formatDateTime, formatNumber, formatRupiah, parseRupiahInput } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { PaymentDestination } from "@/services/wallet.service";
import type { Topup, WalletTransaction } from "@/types/models";

const PRESETS = [20_000, 50_000, 100_000, 250_000, 500_000, 1_000_000];

const WALLET_TYPE_LABEL: Record<string, string> = {
  topup: "Top up saldo",
  pembayaran: "Pembayaran pesanan",
  refund: "Refund pesanan",
  penyesuaian_admin: "Penyesuaian admin",
  langganan: "Pembelian langganan",
  pembatalan_topup: "Pembatalan top up",
};

function PaymentDestinations({ destination }: { destination: PaymentDestination }) {
  const rows = [
    destination.bankAccount ? { icon: Banknote, label: "Transfer Bank", value: destination.bankAccount } : null,
    destination.danaNumber ? { icon: Wallet, label: "DANA", value: destination.danaNumber } : null,
    destination.gopayNumber ? { icon: Wallet, label: "GoPay", value: destination.gopayNumber } : null,
  ].filter(Boolean) as { icon: typeof Banknote; label: string; value: string }[];

  return (
    <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
      <div className="space-y-2.5">
        {rows.map((row) => {
          const Icon = row.icon;
          return (
            <div key={row.label} className="flex items-start gap-2.5 text-sm">
              <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-primary-light text-primary-dark">
                <Icon className="size-4" />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-muted">{row.label}</p>
                <p className="break-words font-semibold text-ink">{row.value}</p>
              </div>
            </div>
          );
        })}
        {rows.length === 0 && !destination.qrisUrl ? (
          <p className="text-sm text-muted">Admin belum mengatur rekening tujuan top up. Hubungi admin TerasUsaha untuk informasi pembayaran.</p>
        ) : null}
      </div>
      {destination.qrisUrl ? (
        <div className="text-center">
          <p className="mb-1.5 text-[11px] font-medium text-muted">QRIS Admin</p>
          <img src={destination.qrisUrl} alt="QRIS Admin TerasUsaha" className="mx-auto size-32 rounded-xl border border-line bg-white object-contain p-1.5" />
          <a href={destination.qrisUrl} download="QRIS-TerasUsaha.png" className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline">
            <Download className="size-3" /> Unduh QRIS
          </a>
        </div>
      ) : null}
    </div>
  );
}

function TopupItem({
  topup,
  destination,
  onChanged,
}: {
  topup: Topup;
  destination: PaymentDestination;
  onChanged: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [proofUrl, setProofUrl] = useState(topup.proofUrl ?? "");
  const [sending, setSending] = useState(false);

  const pending = topup.status === "menunggu_pembayaran" || topup.status === "menunggu_verifikasi";
  const canAttach = topup.status !== "disetujui" && topup.status !== "ditolak";
  const showInstructions = pending && !open;

  async function sendProof() {
    if (!proofUrl) {
      toast.error("Unggah foto bukti transfer terlebih dahulu.");
      return;
    }
    setSending(true);
    try {
      const res = await attachTopupProofAction({ topupId: topup.id, proofUrl });
      if (!res.ok) {
        toast.error(res.error ?? "Gagal mengirim bukti transfer.");
        return;
      }
      toast.success(res.message ?? "Bukti top up terkirim.");
      setOpen(false);
      onChanged();
    } catch {
      toast.error("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setSending(false);
    }
  }

  return (
    <li className="rounded-2xl border border-line bg-surface p-4 shadow-[var(--shadow-soft)] sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-display text-lg font-extrabold text-ink">{formatRupiah(topup.amount)}</p>
          <p className="mt-0.5 text-xs text-muted">
            #{topup.id} · Diajukan {formatDateTime(topup.createdAt)}
          </p>
          {topup.note ? <p className="mt-1 text-xs text-muted">Catatan: {topup.note}</p> : null}
        </div>
        <TopupStatusBadge status={topup.status} />
      </div>

      {topup.status === "menunggu_pembayaran" && topup.expiresAt ? (
        <p className="mt-2.5 flex items-center gap-1.5 text-xs font-medium text-amber-800">
          <Clock className="size-3.5" /> Selesaikan transfer &amp; unggah bukti dalam{" "}
          <Countdown to={topup.expiresAt} expiredLabel="waktu habis" className="font-bold tabular-nums" />
        </p>
      ) : null}

      {topup.status === "ditolak" && topup.adminNote ? (
        <p className="mt-2.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs leading-relaxed text-red-700">
          Alasan penolakan: {topup.adminNote}
        </p>
      ) : null}

      {topup.proofUrl ? (
        <div className="mt-3">
          <a href={topup.proofUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-line bg-background py-1.5 pl-1.5 pr-3 text-xs font-semibold text-ink transition hover:border-primary/30">
            <img src={topup.proofUrl} alt="Bukti top up" className="size-10 rounded-lg object-cover" />
            <span className="inline-flex items-center gap-1">
              <ImageIcon className="size-3.5" /> Lihat bukti transfer
            </span>
          </a>
        </div>
      ) : null}

      {showInstructions ? (
        <div className="mt-4 rounded-2xl border border-line bg-background p-4">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-ink">
            <QrCode className="size-4 text-primary" /> Instruksi Pembayaran Top Up
          </p>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            Transfer tepat <strong className="text-ink">{formatRupiah(topup.amount)}</strong> ke QRIS/rekening resmi Admin TerasUsaha di bawah ini, lalu unggah bukti transfernya.
          </p>
          <div className="mt-3">
            <PaymentDestinations destination={destination} />
          </div>
          {canAttach ? (
            <Button size="sm" className="mt-4" onClick={() => { setProofUrl(topup.proofUrl ?? ""); setOpen(true); }}>
              <Upload className="size-3.5" /> {topup.proofUrl ? "Ganti Bukti Transfer" : "Unggah Bukti Transfer"}
            </Button>
          ) : null}
        </div>
      ) : null}

      {!open && canAttach && !pending ? (
        <Button size="sm" variant="outline" className="mt-3" onClick={() => { setProofUrl(topup.proofUrl ?? ""); setOpen(true); }}>
          <Upload className="size-3.5" /> {topup.proofUrl ? "Ganti Bukti Transfer" : "Unggah Bukti Transfer"}
        </Button>
      ) : null}

      {open ? (
        <div className="mt-4 rounded-2xl border border-primary/20 bg-primary-soft p-4">
          <p className="text-sm font-semibold text-ink">Unggah bukti transfer {formatRupiah(topup.amount)}</p>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            Bukti akan diverifikasi manual oleh admin. Saldo bertambah setelah top up disetujui.
          </p>
          <div className="mt-3 max-w-sm">
            <ImageUpload
              value={proofUrl}
              onChange={setProofUrl}
              folder="proofs"
              aspect="aspect-[16/9]"
              label="Pilih foto bukti transfer"
              hint="JPG/PNG/WebP, nominal & tujuan terlihat jelas. Dikompresi otomatis."
            />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" onClick={() => void sendProof()} disabled={sending || !proofUrl}>
              {sending ? <Loader2 className="size-3.5 animate-spin" /> : <ShieldCheck className="size-3.5" />}
              {sending ? "Mengirim…" : "Kirim Bukti Transfer"}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setOpen(false)} disabled={sending}>
              Batal
            </Button>
          </div>
        </div>
      ) : null}
    </li>
  );
}

export function WalletClient({
  balance,
  points,
  topups,
  history,
  destination,
}: {
  balance: number;
  points: number;
  topups: Topup[];
  history: WalletTransaction[];
  destination: PaymentDestination;
}) {
  const router = useRouter();
  const [amountInput, setAmountInput] = useState("");
  const [note, setNote] = useState("");
  const [creating, setCreating] = useState(false);
  const [activeTopupId, setActiveTopupId] = useState<string | null>(null);
  const [activeProofUrl, setActiveProofUrl] = useState("");
  const [sendingActive, setSendingActive] = useState(false);

  const amount = useMemo(() => parseRupiahInput(amountInput), [amountInput]);
  const amountValid = amount >= BUSINESS.topupMinAmount && amount <= BUSINESS.topupMaxAmount;
  const activeTopup = activeTopupId ? topups.find((t) => t.id === activeTopupId) ?? null : null;

  function refresh() {
    router.refresh();
  }

  async function createTopup() {
    if (!amountValid) {
      toast.error(
        `Nominal top up harus antara ${formatRupiah(BUSINESS.topupMinAmount)} dan ${formatRupiah(BUSINESS.topupMaxAmount)}.`,
      );
      return;
    }
    setCreating(true);
    try {
      const res = await createTopupAction({ amount, note: note.trim() || null });
      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Gagal membuat tagihan top up.");
        return;
      }
      toast.success(res.message ?? "Tagihan top up dibuat.");
      setActiveTopupId(res.data.topup.id);
      setActiveProofUrl("");
      setAmountInput("");
      setNote("");
      refresh();
    } catch {
      toast.error("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setCreating(false);
    }
  }

  async function sendActiveProof() {
    if (!activeTopup) return;
    if (!activeProofUrl) {
      toast.error("Unggah foto bukti transfer terlebih dahulu.");
      return;
    }
    setSendingActive(true);
    try {
      const res = await attachTopupProofAction({ topupId: activeTopup.id, proofUrl: activeProofUrl });
      if (!res.ok) {
        toast.error(res.error ?? "Gagal mengirim bukti transfer.");
        return;
      }
      toast.success(res.message ?? "Bukti top up terkirim.");
      setActiveTopupId(null);
      setActiveProofUrl("");
      refresh();
    } catch {
      toast.error("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setSendingActive(false);
    }
  }

  return (
    <div>
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">Dompet &amp; Top Up</h1>
          <p className="mt-1 text-sm text-muted">Kelola saldo TerasUsaha untuk belanja cepat dan pembayaran langganan mitra.</p>
        </div>
        <Button asChild variant="outline" size="sm">
          <a href="/api/orders/export?type=topups" download>
            <Download className="size-3.5" /> Ekspor Riwayat Top Up
          </a>
        </Button>
      </div>

      {/* Ringkasan saldo */}
      <div className="grid gap-4 md:grid-cols-[1.4fr_1fr]">
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary-dark via-primary to-emerald-700 p-6 text-white shadow-[var(--shadow-lift)]">
          <div className="absolute -right-10 -top-10 size-40 rounded-full bg-white/10" aria-hidden="true" />
          <div className="absolute -bottom-14 right-16 size-32 rounded-full bg-accent/20" aria-hidden="true" />
          <div className="relative">
            <p className="flex items-center gap-2 text-sm font-medium text-emerald-100">
              <Wallet className="size-4" /> Saldo TerasUsaha
            </p>
            <p className="mt-2 font-display text-4xl font-extrabold tracking-tight">{formatRupiah(balance)}</p>
            <p className="mt-1.5 text-xs text-emerald-100/90">Saldo dapat dipakai untuk belanja di semua mitra dan membeli langganan Plus/Go.</p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Button asChild variant="accent" size="sm">
                <a href="#topup-form">
                  <Plus className="size-3.5" /> Top Up Saldo
                </a>
              </Button>
              <Button asChild size="sm" variant="outline" className="border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white">
                <Link href="/explore">Belanja Sekarang</Link>
              </Button>
            </div>
          </div>
        </section>

        <section className="rounded-3xl border border-line bg-surface p-6 shadow-[var(--shadow-soft)]">
          <p className="flex items-center gap-2 text-sm font-medium text-muted">
            <Gift className="size-4 text-amber-500" /> Poin Loyalitas
          </p>
          <p className="mt-2 font-display text-3xl font-extrabold tracking-tight text-ink">{formatNumber(points)} poin</p>
          <p className="mt-1.5 text-xs leading-relaxed text-muted">
            Setara diskon hingga <strong className="text-ink">{formatRupiah(Math.floor(points / 300) * 1000)}</strong> (300 poin = Rp1.000).
          </p>
          <Button asChild variant="secondary" size="sm" className="mt-4">
            <Link href="/customer/rewards">Lihat Poin &amp; Reward</Link>
          </Button>
        </section>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_380px] lg:items-start">
        {/* Form top up */}
        <div className="space-y-5">
          <section id="topup-form" className="scroll-mt-24 rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)] sm:p-6">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
              <Plus className="size-5 text-primary" /> Buat Tagihan Top Up
            </h2>
            <p className="mt-1 text-sm text-muted">
              Pilih nominal, transfer ke rekening/QRIS Admin, lalu unggah bukti. Batas pembayaran {BUSINESS.topupExpiryMinutes} menit.
            </p>

            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {PRESETS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setAmountInput(String(p))}
                  className={cn(
                    "rounded-xl border px-3 py-2.5 text-sm font-semibold transition",
                    amount === p ? "border-primary bg-primary-soft text-primary-dark ring-2 ring-primary/15" : "border-line bg-surface text-ink hover:border-primary/30",
                  )}
                >
                  {formatRupiah(p)}
                </button>
              ))}
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="topup-amount">Nominal lain (Rp)</Label>
                <Input
                  id="topup-amount"
                  inputMode="numeric"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value.replace(/[^\d]/g, ""))}
                  placeholder="Contoh: 75000"
                />
                <p className="mt-1.5 text-xs text-muted">
                  Min. {formatRupiah(BUSINESS.topupMinAmount)} · Maks. {formatRupiah(BUSINESS.topupMaxAmount)}
                  {amount > 0 ? <> · Nominal: <strong className="text-ink">{formatRupiah(amount)}</strong></> : null}
                </p>
              </div>
              <div>
                <Label htmlFor="topup-note">Catatan (opsional)</Label>
                <Textarea id="topup-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} rows={2} placeholder="Contoh: top up untuk belanja mingguan." />
              </div>
            </div>

            <Button className="mt-4 w-full sm:w-auto" onClick={() => void createTopup()} disabled={creating || !amountValid}>
              {creating ? <Loader2 className="size-4 animate-spin" /> : <ReceiptText className="size-4" />}
              {creating ? "Membuat tagihan…" : "Buat Tagihan Top Up"}
            </Button>
          </section>

          {/* Tagihan aktif */}
          {activeTopup ? (
            <section className="rounded-2xl border-2 border-primary/30 bg-surface p-5 shadow-[var(--shadow-lift)] sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
                    <QrCode className="size-5 text-primary" /> Selesaikan Pembayaran Top Up
                  </h2>
                  <p className="mt-1 text-sm text-muted">
                    Tagihan <span className="font-semibold text-ink">#{activeTopup.id}</span> sebesar{" "}
                    <span className="font-display text-lg font-extrabold text-primary">{formatRupiah(activeTopup.amount)}</span>
                  </p>
                </div>
                {activeTopup.status === "menunggu_pembayaran" ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-right">
                    <p className="flex items-center justify-end gap-1 text-[11px] font-semibold text-amber-800">
                      <Clock className="size-3.5" /> Batas pembayaran
                    </p>
                    <Countdown to={activeTopup.expiresAt} expiredLabel="Waktu habis" className="font-display text-xl font-extrabold tabular-nums text-amber-900" />
                  </div>
                ) : null}
              </div>

              <div className="mt-4 rounded-2xl border border-line bg-background p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">QRIS / Rekening Resmi Admin</p>
                <div className="mt-3">
                  <PaymentDestinations destination={destination} />
                </div>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_1fr] sm:items-start">
                <div className="rounded-2xl border border-line bg-background p-4">
                  <p className="text-sm font-semibold text-ink">Unggah Bukti Transfer</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted">Pastikan nominal dan tujuan transfer terlihat jelas.</p>
                  <div className="mt-3">
                    <ImageUpload
                      value={activeProofUrl}
                      onChange={setActiveProofUrl}
                      folder="proofs"
                      aspect="aspect-[16/9]"
                      label="Pilih foto bukti transfer"
                      hint="JPG/PNG/WebP, dikompresi otomatis."
                    />
                  </div>
                  <Button className="mt-3 w-full" onClick={() => void sendActiveProof()} disabled={sendingActive || !activeProofUrl}>
                    {sendingActive ? <Loader2 className="size-4 animate-spin" /> : <ShieldCheck className="size-4" />}
                    {sendingActive ? "Mengirim bukti…" : "Kirim Bukti Transfer"}
                  </Button>
                </div>
                <div className="rounded-2xl bg-primary-soft p-4 text-xs leading-relaxed text-primary-dark">
                  <p className="flex items-center gap-1.5 text-sm font-semibold"><Info className="size-4" /> Cara kerja top up</p>
                  <ol className="mt-2 list-decimal space-y-1.5 pl-4">
                    <li>Transfer tepat <strong>{formatRupiah(activeTopup.amount)}</strong> ke salah satu tujuan pembayaran resmi di samping.</li>
                    <li>Unggah foto bukti transfer melalui formulir ini.</li>
                    <li>Admin memverifikasi secara manual. Setelah disetujui, saldo otomatis bertambah.</li>
                  </ol>
                  <p className="mt-2.5">
                    Top up yang belum dibayar hingga batas waktu akan ditandai <strong>kedaluwarsa</strong>, namun Anda tetap dapat mengunggah bukti untuk ditinjau admin.
                  </p>
                </div>
              </div>
            </section>
          ) : null}

          {/* Riwayat top up */}
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
                <ReceiptText className="size-5 text-primary" /> Riwayat Top Up
              </h2>
              <Badge variant="outline">{topups.length} transaksi</Badge>
            </div>
            {topups.length === 0 ? (
              <EmptyState title="Belum ada transaksi top up" description="Buat tagihan top up pertama Anda menggunakan formulir di atas." />
            ) : (
              <ul className="space-y-3.5">
                {topups.map((topup) => (
                  <TopupItem
                    key={topup.id}
                    topup={topup}
                    destination={destination}
                    onChanged={() => {
                      setActiveTopupId(null);
                      refresh();
                    }}
                  />
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Mutasi saldo */}
        <aside className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)] lg:sticky lg:top-24">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
            <History className="size-5 text-primary" /> Mutasi Saldo
          </h2>
          <p className="mt-1 text-xs text-muted">Seluruh perubahan saldo tercatat permanen di buku besar (ledger).</p>
          {history.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-line bg-background px-4 py-6 text-center text-sm text-muted">Belum ada mutasi saldo.</p>
          ) : (
            <ul className="mt-4 max-h-[560px] space-y-3 overflow-y-auto pr-1">
              {history.map((tx) => {
                const incoming = tx.amount >= 0;
                return (
                  <li key={tx.id} className="flex items-start gap-2.5 border-b border-line pb-3 last:border-0 last:pb-0">
                    <span
                      className={cn(
                        "mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg",
                        incoming ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700",
                      )}
                    >
                      {incoming ? <ArrowDownLeft className="size-4" /> : <ArrowUpRight className="size-4" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-ink">{WALLET_TYPE_LABEL[tx.type] ?? tx.type}</p>
                      {tx.note ? <p className="mt-0.5 line-clamp-2 text-xs text-muted">{tx.note}</p> : null}
                      <p className="mt-0.5 text-[11px] text-muted">{formatDateTime(tx.createdAt)}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className={cn("text-sm font-bold", incoming ? "text-emerald-700" : "text-rose-700")}>
                        {incoming ? "+" : "−"} {formatRupiah(Math.abs(tx.amount))}
                      </p>
                      <p className="text-[11px] text-muted">Saldo {formatRupiah(tx.balanceAfter)}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}
