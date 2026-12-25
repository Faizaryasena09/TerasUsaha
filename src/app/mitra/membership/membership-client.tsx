"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ArrowUpCircle,
  Check,
  CheckCircle2,
  Crown,
  History,
  Info,
  Loader2,
  Rocket,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PageHeading } from "@/components/dashboard/dashboard-shell";
import { purchaseMembershipAction } from "@/actions/mitra.actions";
import { BUSINESS, REGULER_LIMITS } from "@/config/business";
import { formatDate, formatDateTime, formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";

type MembershipRow = {
  id: string;
  plan: "plus" | "go";
  price: number;
  durationDays: number;
  startsAt: string;
  endsAt: string;
  status: "aktif" | "kedaluwarsa" | "dibatalkan";
  createdAt: string;
};

const PLAN_NAME: Record<string, string> = { reguler: "Reguler", plus: "TerasUsaha Plus", go: "TerasUsaha Go" };

const MEMBERSHIP_STATUS: Record<string, { label: string; variant: "default" | "muted" | "danger" | "accent" }> = {
  aktif: { label: "Aktif", variant: "default" },
  kedaluwarsa: { label: "Kedaluwarsa", variant: "muted" },
  dibatalkan: { label: "Digantikan / Dibatalkan", variant: "accent" },
};

export function MembershipClient({
  plan,
  balance,
  plusExpiresAt,
  goExpiresAt,
  limits,
  prices,
  memberships,
}: {
  plan: string;
  balance: number;
  plusExpiresAt: string | null;
  goExpiresAt: string | null;
  limits: {
    adminFeePerPortion: number;
    bannerSlots: number;
    aiDailyLimit: number;
    baseBannerSlots: number;
    bonusBannerSlots: number;
    bonusPlusGoSlots: number;
  };
  prices: { plus: number; go: number; goRegular: number; goUpgrade: number };
  memberships: MembershipRow[];
}) {
  const router = useRouter();
  const [target, setTarget] = useState<"plus" | "go" | null>(null);
  const [buying, setBuying] = useState(false);
  const [error, setError] = useState("");

  const plusDef = BUSINESS.plans.plus;
  const goDef = BUSINESS.plans.go;
  const goIsUpgrade = plan === "plus" && prices.go === prices.goUpgrade;
  const targetPrice = target === "plus" ? prices.plus : target === "go" ? prices.go : 0;
  const targetName = target === "plus" ? plusDef.name : target === "go" ? goDef.name : "";
  const targetDuration = target === "plus" ? plusDef.durationDays : goDef.durationDays;
  const affordable = balance >= targetPrice;
  const goActive = plan === "go";

  function openPurchase(next: "plus" | "go") {
    setError("");
    setTarget(next);
  }

  async function confirmPurchase() {
    if (!target) return;
    setBuying(true);
    setError("");
    try {
      const res = await purchaseMembershipAction({ plan: target });
      if (!res.ok) {
        setError(res.error ?? "Pembelian langganan gagal.");
        toast.error(res.error ?? "Pembelian langganan gagal.");
        return;
      }
      toast.success(res.message ?? "Langganan berhasil diaktifkan.");
      setTarget(null);
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setBuying(false);
    }
  }

  const comparison = [
    { label: "Harga", reguler: "Gratis", plus: `${formatRupiah(plusDef.price)} / ${plusDef.durationDays} hari`, go: `${formatRupiah(goDef.price)} / ${goDef.durationDays} hari` },
    { label: "Biaya admin per porsi", reguler: formatRupiah(REGULER_LIMITS.adminFeePerPortion), plus: formatRupiah(plusDef.adminFeePerPortion), go: formatRupiah(goDef.adminFeePerPortion) },
    { label: "Halaman toko eksklusif", reguler: "—", plus: "Termasuk", go: "Termasuk" },
    { label: "Slot produk di banner utama", reguler: "0", plus: `${plusDef.bannerSlots} slot`, go: `${goDef.bannerSlots} slot` },
    { label: "Kuota AI Koki", reguler: `${REGULER_LIMITS.aiDailyLimit}× / hari`, plus: `${plusDef.aiDailyLimit}× / hari`, go: `${goDef.aiDailyLimit}× / hari` },
  ];

  return (
    <div>
      <PageHeading
        title="Langganan Mitra"
        description="Pilih paket yang sesuai dengan tahap pertumbuhan usaha Anda. Pembayaran menggunakan saldo TerasUsaha."
        actions={
          <Badge variant={plan === "reguler" ? "muted" : "default"}>
            <Crown className="size-3" /> Paket aktif: {PLAN_NAME[plan] ?? plan}
          </Badge>
        }
      />

      {/* Paket aktif */}
      <section className="rounded-3xl border border-line bg-gradient-to-br from-primary-dark via-primary to-emerald-700 p-6 text-white shadow-[var(--shadow-lift)]">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <p className="flex items-center gap-2 text-sm font-medium text-emerald-100">
              <ShieldCheck className="size-4" /> Paket Anda Saat Ini
            </p>
            <h2 className="mt-1.5 font-display text-3xl font-extrabold tracking-tight">{PLAN_NAME[plan] ?? plan}</h2>
            {plan === "reguler" ? (
              <p className="mt-1.5 max-w-xl text-sm text-emerald-50/90">
                Anda belum berlangganan. Upgrade ke Plus atau Go untuk membuka halaman toko eksklusif, slot promosi banner utama, biaya admin lebih rendah, dan kuota AI lebih besar.
              </p>
            ) : (
              <p className="mt-1.5 flex items-center gap-1.5 text-sm text-emerald-50/90">
                <CheckCircle2 className="size-4" /> Aktif hingga {formatDate(plan === "go" ? goExpiresAt : plusExpiresAt)}
              </p>
            )}
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-2xl bg-white/10 px-3.5 py-3">
                <p className="text-[11px] text-emerald-100">Biaya admin</p>
                <p className="mt-0.5 font-display text-lg font-extrabold">{formatRupiah(limits.adminFeePerPortion)}<span className="text-xs font-medium text-emerald-100">/porsi</span></p>
              </div>
              <div className="rounded-2xl bg-white/10 px-3.5 py-3">
                <p className="text-[11px] text-emerald-100">Slot banner</p>
                <p className="mt-0.5 font-display text-lg font-extrabold">{limits.bannerSlots} <span className="text-xs font-medium text-emerald-100">slot</span></p>
              </div>
              <div className="rounded-2xl bg-white/10 px-3.5 py-3">
                <p className="text-[11px] text-emerald-100">Kuota AI Koki</p>
                <p className="mt-0.5 font-display text-lg font-extrabold">{limits.aiDailyLimit}× <span className="text-xs font-medium text-emerald-100">/hari</span></p>
              </div>
              <div className="rounded-2xl bg-white/10 px-3.5 py-3">
                <p className="text-[11px] text-emerald-100">Halaman toko</p>
                <p className="mt-0.5 font-display text-lg font-extrabold">{plan === "reguler" ? "Tidak" : "Aktif"}</p>
              </div>
            </div>
            {limits.bonusBannerSlots + limits.bonusPlusGoSlots > 0 ? (
              <p className="mt-3 text-xs text-emerald-50/90">
                Termasuk slot bonus hasil tukar poin: {limits.bonusBannerSlots + limits.bonusPlusGoSlots} slot ({limits.baseBannerSlots} slot bawaan paket).
              </p>
            ) : null}
          </div>
          <div className="w-full shrink-0 rounded-2xl bg-white/10 p-4 lg:w-64">
            <p className="flex items-center gap-1.5 text-xs text-emerald-100"><Wallet className="size-3.5" /> Saldo TerasUsaha</p>
            <p className="mt-1 font-display text-2xl font-extrabold">{formatRupiah(balance)}</p>
            <Button asChild size="sm" variant="accent" className="mt-3 w-full">
              <Link href="/customer/wallet">Top Up Saldo</Link>
            </Button>
            <p className="mt-2 text-[11px] leading-relaxed text-emerald-50/80">Saldo dipakai untuk membeli/perpanjang langganan secara instan.</p>
          </div>
        </div>
      </section>

      {/* Kartu paket */}
      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        {/* Plus */}
        <section className={cn("relative flex flex-col rounded-3xl border bg-surface p-6 shadow-[var(--shadow-soft)]", plan === "plus" ? "border-primary ring-2 ring-primary/15" : "border-line")}>
          {plan === "plus" ? <Badge className="absolute right-5 top-5">Paket aktif</Badge> : null}
          <div className="flex items-center gap-2">
            <span className="grid size-10 place-items-center rounded-xl bg-primary-light text-primary-dark"><Sparkles className="size-5" /></span>
            <div>
              <h2 className="font-display text-xl font-extrabold text-ink">{plusDef.name}</h2>
              <p className="text-xs text-muted">{plusDef.tagline}</p>
            </div>
          </div>
          <p className="mt-5 font-display text-4xl font-extrabold tracking-tight text-ink">
            {formatRupiah(prices.plus)} <span className="text-sm font-semibold text-muted">/ {plusDef.durationDays} hari</span>
          </p>
          <ul className="mt-4 space-y-2.5 text-sm">
            {plusDef.benefits.map((b) => (
              <li key={b} className="flex items-start gap-2 text-ink">
                <Check className="mt-0.5 size-4 shrink-0 text-primary" /> {b}
              </li>
            ))}
          </ul>
          {goActive ? (
            <p className="mt-4 rounded-xl bg-background px-3.5 py-2.5 text-xs leading-relaxed text-muted">
              Paket Go Anda masih aktif. Perpanjang Go atau tunggu masa aktifnya berakhir sebelum beralih ke Plus.
            </p>
          ) : plan === "plus" ? (
            <p className="mt-4 text-xs leading-relaxed text-muted">Perpanjang Plus akan menambah {plusDef.durationDays} hari dari tanggal kedaluwarsa saat ini ({formatDate(plusExpiresAt)}).</p>
          ) : null}
          <Button className="mt-5 w-full" size="lg" disabled={goActive} onClick={() => openPurchase("plus")}>
            <Crown className="size-4" />
            {goActive ? "Tidak tersedia saat Go aktif" : plan === "plus" ? "Perpanjang Plus" : "Pilih Plus"}
          </Button>
        </section>

        {/* Go */}
        <section className={cn("relative flex flex-col rounded-3xl border bg-surface p-6 shadow-[var(--shadow-soft)]", plan === "go" ? "border-primary ring-2 ring-primary/15" : "border-amber-200")}>
          <div className="absolute right-5 top-5 flex gap-1.5">
            {goIsUpgrade ? <Badge variant="accent">Harga upgrade</Badge> : null}
            {plan === "go" ? <Badge>Paket aktif</Badge> : <Badge variant="accent">Paling lengkap</Badge>}
          </div>
          <div className="flex items-center gap-2">
            <span className="grid size-10 place-items-center rounded-xl bg-amber-100 text-amber-700"><Rocket className="size-5" /></span>
            <div>
              <h2 className="font-display text-xl font-extrabold text-ink">{goDef.name}</h2>
              <p className="text-xs text-muted">{goDef.tagline}</p>
            </div>
          </div>
          <p className="mt-5 font-display text-4xl font-extrabold tracking-tight text-ink">
            {formatRupiah(prices.go)} <span className="text-sm font-semibold text-muted">/ {goDef.durationDays} hari</span>
          </p>
          {goIsUpgrade ? (
            <p className="mt-1 text-xs font-medium text-amber-800">
              Harga normal {formatRupiah(prices.goRegular)}. Anda mendapat harga upgrade {formatRupiah(prices.goUpgrade)} karena Plus sedang aktif — paket Plus diakhiri dan masa aktif Go dimulai hari ini.
            </p>
          ) : null}
          <ul className="mt-4 space-y-2.5 text-sm">
            {goDef.benefits.map((b) => (
              <li key={b} className="flex items-start gap-2 text-ink">
                <Check className="mt-0.5 size-4 shrink-0 text-primary" /> {b}
              </li>
            ))}
          </ul>
          {plan === "go" ? (
            <p className="mt-4 text-xs leading-relaxed text-muted">Perpanjang Go akan menambah {goDef.durationDays} hari dari tanggal kedaluwarsa saat ini ({formatDate(goExpiresAt)}).</p>
          ) : null}
          <Button className="mt-5 w-full" size="lg" variant={plan === "go" ? "outline" : "default"} onClick={() => openPurchase("go")}>
            <ArrowUpCircle className="size-4" />
            {plan === "go" ? "Perpanjang Go" : goIsUpgrade ? `Upgrade ke Go · ${formatRupiah(prices.go)}` : "Pilih Go"}
          </Button>
        </section>
      </div>

      {/* Perbandingan paket */}
      <section className="mt-6 overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-soft)]">
        <div className="border-b border-line px-5 py-4">
          <h2 className="font-display text-lg font-bold text-ink">Perbandingan Paket</h2>
          <p className="mt-0.5 text-xs text-muted">Semua paket dapat berjualan di katalog TerasUsaha. Perbedaan utama ada pada biaya admin, slot promosi, halaman toko, dan kuota AI.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead>
              <tr className="border-b border-line bg-background/60 text-xs uppercase tracking-wide text-muted">
                <th className="px-5 py-3 font-semibold">Fitur</th>
                <th className={cn("px-5 py-3 font-semibold", plan === "reguler" && "text-primary-dark")}>Reguler</th>
                <th className={cn("px-5 py-3 font-semibold", plan === "plus" && "text-primary-dark")}>Plus</th>
                <th className={cn("px-5 py-3 font-semibold", plan === "go" && "text-primary-dark")}>Go</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {comparison.map((row) => (
                <tr key={row.label}>
                  <td className="px-5 py-3 font-medium text-ink">{row.label}</td>
                  <td className="px-5 py-3 text-muted">{row.reguler}</td>
                  <td className="px-5 py-3 font-semibold text-primary-dark">{row.plus}</td>
                  <td className="px-5 py-3 font-semibold text-primary-dark">{row.go}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Riwayat langganan */}
      <section className="mt-6 rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)] sm:p-6">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
          <History className="size-5 text-primary" /> Riwayat Langganan
        </h2>
        {memberships.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-line bg-background px-4 py-8 text-center text-sm text-muted">Belum ada riwayat langganan. Pilih paket Plus atau Go di atas untuk memulai.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs uppercase tracking-wide text-muted">
                  <th className="pb-2.5 pr-4 font-semibold">Paket</th>
                  <th className="pb-2.5 pr-4 font-semibold">Harga</th>
                  <th className="pb-2.5 pr-4 font-semibold">Masa Aktif</th>
                  <th className="pb-2.5 pr-4 font-semibold">Dibeli</th>
                  <th className="pb-2.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {memberships.map((m) => {
                  const st = MEMBERSHIP_STATUS[m.status] ?? MEMBERSHIP_STATUS.kedaluwarsa;
                  return (
                    <tr key={m.id}>
                      <td className="py-3 pr-4 font-semibold text-ink">{m.plan === "go" ? "Go" : "Plus"}</td>
                      <td className="py-3 pr-4 text-ink">{formatRupiah(m.price)}</td>
                      <td className="py-3 pr-4 text-muted">
                        {formatDate(m.startsAt)} – {formatDate(m.endsAt)} <span className="text-xs">({m.durationDays} hari)</span>
                      </td>
                      <td className="py-3 pr-4 text-muted">{formatDateTime(m.createdAt)}</td>
                      <td className="py-3">
                        <Badge variant={st.variant}>{st.label}</Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p className="mt-4 flex items-start gap-2 rounded-2xl border border-line bg-primary-soft px-4 py-3 text-xs leading-relaxed text-primary-dark">
        <Info className="mt-0.5 size-4 shrink-0" />
        <span>
          Langganan tidak diperpanjang otomatis. Saat masa aktif berakhir, paket kembali ke Reguler: halaman toko dinonaktifkan dan promosi produk di banner utama dihentikan otomatis. Saldo yang sudah terpotong tidak dapat dikembalikan, namun sisa masa aktif Plus yang di-upgrade ke Go digantikan oleh masa aktif Go baru.
        </span>
      </p>

      {/* Dialog konfirmasi pembelian */}
      <Dialog open={Boolean(target)} onOpenChange={(o) => { if (!o && !buying) setTarget(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {target === "go" && goIsUpgrade ? "Upgrade ke TerasUsaha Go?" : plan === target ? `Perpanjang ${targetName}?` : `Aktifkan ${targetName}?`}
            </DialogTitle>
            <DialogDescription>
              {target === "go" && goIsUpgrade
                ? "Paket Plus Anda akan diakhiri dan masa aktif Go 30 hari dimulai hari ini. Saldo dipotong sebesar harga upgrade."
                : `Saldo TerasUsaha Anda akan dipotong sebesar harga paket. Masa aktif ${targetDuration} hari ditambahkan sesuai ketentuan paket.`}
            </DialogDescription>
          </DialogHeader>
          <div className="px-6 py-5">
            <dl className="space-y-2.5 rounded-2xl border border-line bg-background p-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">Paket</dt>
                <dd className="font-semibold text-ink">{targetName} · {targetDuration} hari</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Harga</dt>
                <dd className="font-display text-lg font-extrabold text-primary">{formatRupiah(targetPrice)}</dd>
              </div>
              <div className="flex justify-between border-t border-line pt-2.5">
                <dt className="text-muted">Saldo Anda</dt>
                <dd className="font-semibold text-ink">{formatRupiah(balance)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Sisa saldo setelah bayar</dt>
                <dd className={cn("font-semibold", affordable ? "text-ink" : "text-red-600")}>{formatRupiah(Math.max(0, balance - targetPrice))}</dd>
              </div>
            </dl>
            {!affordable ? (
              <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-900">
                Saldo Anda kurang {formatRupiah(Math.max(0, targetPrice - balance))}. Top up saldo terlebih dahulu, lalu kembali ke halaman ini.
              </p>
            ) : null}
            {error ? (
              <p role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs leading-relaxed text-red-700">
                {error}
              </p>
            ) : null}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTarget(null)} disabled={buying}>
              Batal
            </Button>
            {!affordable ? (
              <Button asChild variant="accent">
                <Link href="/customer/wallet">Top Up Saldo</Link>
              </Button>
            ) : (
              <Button onClick={() => void confirmPurchase()} disabled={buying}>
                {buying ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
                {buying ? "Memproses…" : `Bayar ${formatRupiah(targetPrice)} dengan Saldo`}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
