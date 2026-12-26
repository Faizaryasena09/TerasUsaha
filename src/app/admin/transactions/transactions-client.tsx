"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Crown,
  Download,
  ImageIcon,
  Loader2,
  ReceiptText,
  Wallet,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/shared/charts";
import { TopupStatusBadge } from "@/components/shared/status-badge";
import { PageHeading } from "@/components/dashboard/dashboard-shell";
import { approveTopupAction, rejectTopupAction } from "@/actions/wallet.actions";
import { formatDateTime, formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";

type TopupRow = {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  userPhone: string;
  storeName: string | null;
  amount: number;
  proofUrl: string | null;
  status: string;
  note: string | null;
  adminNote: string | null;
  createdAt: string;
  expiresAt: string;
  reviewedAt: string | null;
};

type WalletRow = {
  id: string;
  userName: string;
  userEmail: string;
  type: string;
  amount: number;
  balanceAfter: number;
  note: string | null;
  createdAt: string;
};

type MembershipRow = {
  id: string;
  userName: string;
  userEmail: string;
  storeName: string | null;
  plan: string;
  price: number;
  durationDays: number;
  startsAt: string;
  endsAt: string;
  status: string;
  createdAt: string;
};

type TabKey = "topups" | "wallet" | "memberships";

const TOPUP_FILTERS: { key: string; label: string }[] = [
  { key: "semua", label: "Semua" },
  { key: "menunggu_verifikasi", label: "Perlu Verifikasi" },
  { key: "menunggu_pembayaran", label: "Belum Dibayar" },
  { key: "kedaluwarsa", label: "Kedaluwarsa" },
  { key: "disetujui", label: "Disetujui" },
  { key: "ditolak", label: "Ditolak" },
];

const WALLET_TYPE_LABEL: Record<string, string> = {
  topup: "Top up TerasPay",
  pembayaran: "Pembayaran pesanan",
  refund: "Refund pesanan",
  penyesuaian_admin: "Penyesuaian admin",
  langganan: "Pembelian langganan",
  pembatalan_topup: "Pembatalan top up",
};

const MEMBERSHIP_STATUS_LABEL: Record<string, string> = {
  aktif: "Aktif",
  kedaluwarsa: "Kedaluwarsa",
  dibatalkan: "Digantikan / Dibatalkan",
};

export function TransactionsAdminClient({
  topups,
  walletTx,
  memberships,
  initialStatus,
  initialTab,
}: {
  topups: TopupRow[];
  walletTx: WalletRow[];
  memberships: MembershipRow[];
  initialStatus: string;
  initialTab: TabKey;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<TabKey>(initialTab);
  const [status, setStatus] = useState(initialStatus);

  const [approveTarget, setApproveTarget] = useState<TopupRow | null>(null);
  const [rejectTarget, setRejectTarget] = useState<TopupRow | null>(null);
  const [adminNote, setAdminNote] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const counts = useMemo(() => {
    const map: Record<string, number> = { semua: topups.length };
    for (const t of topups) map[t.status] = (map[t.status] ?? 0) + 1;
    return map;
  }, [topups]);

  const needsAction = topups.filter((t) => t.status === "menunggu_verifikasi" || t.status === "menunggu_pembayaran");
  const filteredTopups = useMemo(() => {
    const list = status === "semua" ? topups : topups.filter((t) => t.status === status);
    const priority: Record<string, number> = { menunggu_verifikasi: 0, menunggu_pembayaran: 1 };
    return [...list].sort((a, b) => {
      const pa = priority[a.status] ?? 2;
      const pb = priority[b.status] ?? 2;
      if (pa !== pb) return pa - pb;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [topups, status]);

  const pendingAmount = needsAction.reduce((s, t) => s + t.amount, 0);
  const approvedAmount = topups.filter((t) => t.status === "disetujui").reduce((s, t) => s + t.amount, 0);
  const membershipRevenue = memberships.reduce((s, m) => s + (m.status === "dibatalkan" ? 0 : m.price), 0);

  const tabs: { key: TabKey; label: string; count: number }[] = [
    { key: "topups", label: "Top Up Saldo", count: topups.length },
    { key: "wallet", label: "Mutasi Saldo", count: walletTx.length },
    { key: "memberships", label: "Langganan Mitra", count: memberships.length },
  ];

  function changeStatus(next: string) {
    setStatus(next);
    const params = new URLSearchParams();
    if (tab !== "topups") params.set("tab", tab);
    if (next !== "semua") params.set("status", next);
    const qs = params.toString();
    router.replace(qs ? `/admin/transactions?${qs}` : "/admin/transactions");
  }

  function changeTab(next: TabKey) {
    setTab(next);
    const params = new URLSearchParams();
    if (next !== "topups") params.set("tab", next);
    if (status !== "semua") params.set("status", status);
    const qs = params.toString();
    router.replace(qs ? `/admin/transactions?${qs}` : "/admin/transactions");
  }

  function openApprove(t: TopupRow) {
    setApproveTarget(t);
    setAdminNote("");
    setError("");
  }

  function openReject(t: TopupRow) {
    setRejectTarget(t);
    setRejectReason("");
    setError("");
  }

  async function confirmApprove() {
    if (!approveTarget) return;
    setError("");
    setBusyId(approveTarget.id);
    try {
      const res = await approveTopupAction({ topupId: approveTarget.id, adminNote: adminNote.trim() || null });
      if (!res.ok) {
        setError(res.error ?? "Top up gagal disetujui.");
        return;
      }
      toast.success(res.message ?? "Top up disetujui.");
      setApproveTarget(null);
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setBusyId(null);
    }
  }

  async function confirmReject() {
    if (!rejectTarget) return;
    if (rejectReason.trim().length < 3) {
      setError("Tuliskan alasan penolakan minimal 3 karakter.");
      return;
    }
    setError("");
    setBusyId(rejectTarget.id);
    try {
      const res = await rejectTopupAction({ topupId: rejectTarget.id, reason: rejectReason.trim() });
      if (!res.ok) {
        setError(res.error ?? "Top up gagal ditolak.");
        return;
      }
      toast.success(res.message ?? "Top up ditolak.");
      setRejectTarget(null);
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
        title="Transaksi & Top Up"
        description="Verifikasi top up saldo secara manual, pantau seluruh mutasi saldo (ledger), dan tinjau riwayat langganan mitra."
        actions={
          <Button asChild variant="outline" size="sm">
            <a href="/api/orders/export?type=topups&scope=admin" download>
              <Download className="size-3.5" /> Ekspor Top Up CSV
            </a>
          </Button>
        }
      />

      {/* Ringkasan */}
      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:p-5">
          <p className="flex items-center gap-2 text-xs font-medium text-amber-800">
            <Clock className="size-3.5" /> Menunggu Tindakan Admin
          </p>
          <p className="mt-1.5 font-display text-2xl font-extrabold text-amber-950">
            {needsAction.length} <span className="text-sm font-semibold text-amber-800">top up</span>
          </p>
          <p className="mt-1 text-[11px] text-amber-800">Total nilai {formatRupiah(pendingAmount)}</p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-4 shadow-[var(--shadow-soft)] sm:p-5">
          <p className="flex items-center gap-2 text-xs font-medium text-muted">
            <CheckCircle2 className="size-3.5 text-primary" /> Top Up Disetujui
          </p>
          <p className="mt-1.5 font-display text-2xl font-extrabold text-ink">{formatRupiah(approvedAmount)}</p>
          <p className="mt-1 text-[11px] text-muted">{counts.disetujui ?? 0} transaksi disetujui</p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-4 shadow-[var(--shadow-soft)] sm:p-5">
          <p className="flex items-center gap-2 text-xs font-medium text-muted">
            <Wallet className="size-3.5 text-primary" /> Mutasi Saldo Tercatat
          </p>
          <p className="mt-1.5 font-display text-2xl font-extrabold text-ink">{walletTx.length}</p>
          <p className="mt-1 text-[11px] text-muted">Menampilkan hingga 200 mutasi terbaru</p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-4 shadow-[var(--shadow-soft)] sm:p-5">
          <p className="flex items-center gap-2 text-xs font-medium text-muted">
            <Crown className="size-3.5 text-amber-500" /> Pendapatan Langganan
          </p>
          <p className="mt-1.5 font-display text-2xl font-extrabold text-ink">{formatRupiah(membershipRevenue)}</p>
          <p className="mt-1 text-[11px] text-muted">Tidak termasuk paket TerasPlus yang di-upgrade ke Go</p>
        </div>
      </div>

      {/* Tab */}
      <div className="mb-4 flex gap-1.5 overflow-x-auto border-b border-line pb-px" role="tablist" aria-label="Jenis transaksi">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => changeTab(t.key)}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-t-xl border-b-2 px-3.5 py-2.5 text-sm font-semibold transition-colors",
              tab === t.key
                ? "border-primary text-primary-dark"
                : "border-transparent text-muted hover:text-ink",
            )}
          >
            {t.key === "topups" ? <ReceiptText className="size-4" /> : t.key === "wallet" ? <Wallet className="size-4" /> : <Crown className="size-4" />}
            {t.label}
            <span className="rounded-full bg-primary-soft px-1.5 text-[10px] leading-4 text-primary-dark">{t.count}</span>
          </button>
        ))}
      </div>

      {/* TAB: TOP UP */}
      {tab === "topups" ? (
        <div>
          <div className="no-scrollbar -mx-1 mb-4 flex gap-1.5 overflow-x-auto px-1 pb-1">
            {TOPUP_FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => changeStatus(f.key)}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
                  status === f.key
                    ? "border-primary bg-primary text-white"
                    : "border-line bg-surface text-muted hover:border-primary/30 hover:text-primary-dark",
                )}
              >
                {f.label}
                <span className={cn("rounded-full px-1.5 text-[10px] leading-4", status === f.key ? "bg-white/20" : "bg-primary-soft text-primary-dark")}>
                  {f.key === "semua" ? counts.semua : (counts[f.key] ?? 0)}
                </span>
              </button>
            ))}
          </div>

          {filteredTopups.length === 0 ? (
            <EmptyState title="Tidak ada transaksi top up" description="Belum ada pengajuan top up pada filter ini." />
          ) : (
            <ul className="space-y-4">
              {filteredTopups.map((t) => {
                const pending = t.status === "menunggu_verifikasi" || t.status === "menunggu_pembayaran";
                const final = t.status === "disetujui" || t.status === "ditolak";
                const busy = busyId === t.id;
                return (
                  <li key={t.id} className="rounded-2xl border border-line bg-surface p-4 shadow-[var(--shadow-soft)] sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-display text-xl font-extrabold text-ink">{formatRupiah(t.amount)}</p>
                        <p className="mt-0.5 text-xs text-muted">
                          #{t.id} Â· Diajukan {formatDateTime(t.createdAt)}
                        </p>
                      </div>
                      <TopupStatusBadge status={t.status} />
                    </div>

                    <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr]">
                      <div className="rounded-xl bg-background p-3.5 text-sm">
                        <p className="text-[11px] font-medium uppercase tracking-wide text-muted">Pengguna</p>
                        <p className="mt-1 font-semibold text-ink">{t.userName}</p>
                        <p className="text-xs text-muted">{t.userEmail}</p>
                        <p className="text-xs text-muted">
                          {t.userPhone || "tanpa nomor HP"}
                          {t.storeName ? ` Â· Toko: ${t.storeName}` : ""}
                        </p>
                        {t.note ? (
                          <p className="mt-2 border-t border-line pt-2 text-xs leading-relaxed text-muted">
                            Catatan pengguna: <span className="text-ink">{t.note}</span>
                          </p>
                        ) : null}
                      </div>

                      <div className="rounded-xl border border-line bg-background p-3.5 text-sm">
                        <p className="text-[11px] font-medium uppercase tracking-wide text-muted">Bukti Transfer</p>
                        {t.proofUrl ? (
                          <a href={t.proofUrl} target="_blank" rel="noreferrer" className="mt-2 flex items-center gap-3 rounded-lg bg-surface p-1.5 transition hover:border-primary/30">
                            <img src={t.proofUrl} alt="Bukti top up" className="size-20 rounded-lg border border-line object-cover" />
                            <span className="text-xs font-semibold text-ink">
                              <span className="flex items-center gap-1.5">
                                <ImageIcon className="size-3.5 text-primary" /> Lihat ukuran penuh
                              </span>
                              <span className="mt-1 block font-normal text-muted">Cocokkan nominal, tujuan, dan waktu transfer sebelum menyetujui.</span>
                            </span>
                          </a>
                        ) : (
                          <p className="mt-1.5 flex items-start gap-1.5 text-xs leading-relaxed text-amber-800">
                            <Clock className="mt-0.5 size-3.5 shrink-0" /> Pengguna belum mengunggah bukti transfer. Batas pembayaran: {formatDateTime(t.expiresAt)}.
                          </p>
                        )}
                      </div>
                    </div>

                    {t.adminNote ? (
                      <p className="mt-3 rounded-xl bg-background px-3.5 py-2.5 text-xs leading-relaxed text-muted">
                        Catatan admin: <span className="text-ink">{t.adminNote}</span>
                        {t.reviewedAt ? ` Â· diproses ${formatDateTime(t.reviewedAt)}` : ""}
                      </p>
                    ) : null}

                    {!final ? (
                      <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-3.5">
                        <Button size="sm" onClick={() => openApprove(t)} disabled={busy}>
                          <CheckCircle2 className="size-3.5" /> Setujui &amp; Tambah Saldo
                        </Button>
                        <Button size="sm" variant="danger-outline" onClick={() => openReject(t)} disabled={busy}>
                          <XCircle className="size-3.5" /> Tolak
                        </Button>
                        {t.status === "kedaluwarsa" ? (
                          <p className="basis-full text-[11px] leading-relaxed text-amber-800">
                            Top up ini sudah melewati batas waktu pembayaran. Anda tetap dapat menyetujuinya bila dana benar-benar sudah masuk.
                          </p>
                        ) : pending && t.proofUrl ? (
                          <p className="basis-full text-[11px] leading-relaxed text-muted">
                            Persetujuan akan menambah saldo pengguna tepat satu kali dan tercatat di ledger serta audit log.
                          </p>
                        ) : null}
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : null}

      {/* TAB: MUTASI SALDO */}
      {tab === "wallet" ? (
        <section className="overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-soft)]">
          {walletTx.length === 0 ? (
            <EmptyState title="Belum ada mutasi saldo" description="Setiap top up, pembayaran, refund, dan penyesuaian admin akan tercatat di sini." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line bg-background/60 text-xs uppercase tracking-wide text-muted">
                    <th className="px-5 py-3 font-semibold">Waktu</th>
                    <th className="px-5 py-3 font-semibold">Pengguna</th>
                    <th className="px-5 py-3 font-semibold">Jenis</th>
                    <th className="px-5 py-3 font-semibold">Nominal</th>
                    <th className="px-5 py-3 font-semibold">Saldo Setelahnya</th>
                    <th className="px-5 py-3 font-semibold">Catatan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {walletTx.map((w) => {
                    const incoming = w.amount >= 0;
                    return (
                      <tr key={w.id}>
                        <td className="whitespace-nowrap px-5 py-3 text-xs text-muted">{formatDateTime(w.createdAt)}</td>
                        <td className="px-5 py-3">
                          <p className="font-medium text-ink">{w.userName}</p>
                          <p className="text-xs text-muted">{w.userEmail}</p>
                        </td>
                        <td className="whitespace-nowrap px-5 py-3">
                          <span className={cn("inline-flex items-center gap-1.5 text-xs font-semibold", incoming ? "text-emerald-700" : "text-rose-700")}>
                            {incoming ? <ArrowDownLeft className="size-3.5" /> : <ArrowUpRight className="size-3.5" />}
                            {WALLET_TYPE_LABEL[w.type] ?? w.type}
                          </span>
                        </td>
                        <td className={cn("whitespace-nowrap px-5 py-3 font-bold", incoming ? "text-emerald-700" : "text-rose-700")}>
                          {incoming ? "+" : "âˆ’"} {formatRupiah(Math.abs(w.amount))}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3 font-medium text-ink">{formatRupiah(w.balanceAfter)}</td>
                        <td className="px-5 py-3 text-xs text-muted">{w.note || "-"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}

      {/* TAB: LANGGANAN */}
      {tab === "memberships" ? (
        <section className="overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-soft)]">
          {memberships.length === 0 ? (
            <EmptyState title="Belum ada langganan" description="Pembelian paket TerasPlus/TerasGo oleh mitra akan tercatat di sini." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line bg-background/60 text-xs uppercase tracking-wide text-muted">
                    <th className="px-5 py-3 font-semibold">Mitra</th>
                    <th className="px-5 py-3 font-semibold">Paket</th>
                    <th className="px-5 py-3 font-semibold">Harga</th>
                    <th className="px-5 py-3 font-semibold">Masa Aktif</th>
                    <th className="px-5 py-3 font-semibold">Dibeli</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {memberships.map((m) => (
                    <tr key={m.id}>
                      <td className="px-5 py-3">
                        <p className="font-medium text-ink">{m.storeName ?? m.userName}</p>
                        <p className="text-xs text-muted">{m.userName} Â· {m.userEmail}</p>
                      </td>
                      <td className="px-5 py-3">
                        <Badge variant={m.plan === "go" ? "accent" : "default"}>{m.plan === "go" ? "Go" : "Plus"}</Badge>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 font-semibold text-ink">{formatRupiah(m.price)}</td>
                      <td className="whitespace-nowrap px-5 py-3 text-xs text-muted">
                        {formatDateTime(m.startsAt)}
                        <br />
                        s/d {formatDateTime(m.endsAt)} ({m.durationDays} hari)
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-xs text-muted">{formatDateTime(m.createdAt)}</td>
                      <td className="px-5 py-3">
                        <Badge variant={m.status === "aktif" ? "default" : m.status === "dibatalkan" ? "accent" : "muted"}>
                          {MEMBERSHIP_STATUS_LABEL[m.status] ?? m.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}

      {/* Dialog setujui top up */}
      <Dialog open={Boolean(approveTarget)} onOpenChange={(open) => { if (!open && busyId === null) setApproveTarget(null); }}>
        <DialogContent className="max-w-md">
          {approveTarget ? (
            <>
              <DialogHeader>
                <DialogTitle>Setujui top up {formatRupiah(approveTarget.amount)}?</DialogTitle>
                <DialogDescription>
                  Saldo <strong>{approveTarget.userName}</strong> ({approveTarget.userEmail}) akan bertambah {formatRupiah(approveTarget.amount)}. Pastikan dana sudah diterima di rekening/QRIS admin.
                </DialogDescription>
              </DialogHeader>
              <div className="px-6 py-5">
                <label htmlFor="approve-note" className="mb-1.5 block text-sm font-medium text-ink">
                  Catatan admin (opsional)
                </label>
                <Textarea
                  id="approve-note"
                  value={adminNote}
                  onChange={(e) => setAdminNote(e.target.value)}
                  maxLength={300}
                  rows={2}
                  placeholder="Contoh: dana masuk BCA 25/12, ref 123456."
                />
                {error ? (
                  <p role="alert" className="mt-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs leading-relaxed text-red-700">
                    {error}
                  </p>
                ) : null}
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setApproveTarget(null)} disabled={busyId !== null}>
                  Batal
                </Button>
                <Button onClick={() => void confirmApprove()} disabled={busyId !== null}>
                  {busyId !== null ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
                  {busyId !== null ? "Memprosesâ€¦" : "Ya, setujui top up"}
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Dialog tolak top up */}
      <Dialog open={Boolean(rejectTarget)} onOpenChange={(open) => { if (!open && busyId === null) setRejectTarget(null); }}>
        <DialogContent className="max-w-md">
          {rejectTarget ? (
            <>
              <DialogHeader>
                <DialogTitle>Tolak top up {formatRupiah(rejectTarget.amount)}?</DialogTitle>
                <DialogDescription>
                  Top up milik <strong>{rejectTarget.userName}</strong> akan ditolak dan saldo tidak ditambahkan. Riwayat tetap tersimpan dengan alasan penolakan.
                </DialogDescription>
              </DialogHeader>
              <div className="px-6 py-5">
                <label htmlFor="reject-reason" className="mb-1.5 block text-sm font-medium text-ink">
                  Alasan penolakan (wajib)
                </label>
                <Textarea
                  id="reject-reason"
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  maxLength={300}
                  rows={3}
                  placeholder="Contoh: dana tidak masuk / nominal transfer tidak sesuai."
                />
                {error ? (
                  <p role="alert" className="mt-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs leading-relaxed text-red-700">
                    {error}
                  </p>
                ) : null}
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setRejectTarget(null)} disabled={busyId !== null}>
                  Batal
                </Button>
                <Button variant="danger" onClick={() => void confirmReject()} disabled={busyId !== null}>
                  {busyId !== null ? <Loader2 className="size-4 animate-spin" /> : <XCircle className="size-4" />}
                  {busyId !== null ? "Memprosesâ€¦" : "Ya, tolak top up"}
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

