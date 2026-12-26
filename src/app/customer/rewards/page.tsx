import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Coins,
  Crown,
  Gift,
  History,
  Megaphone,
  ShoppingBag,
  Store,
  Ticket,
  UserPlus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { requireUser } from "@/lib/auth/session";
import { findUserById } from "@/services/auth.service";
import { getPointHistory } from "@/services/wallet.service";
import { POINT_RULES, getEffectivePlan, getPlanLimits } from "@/config/business";
import { formatDateTime, formatNumber, formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Poin & Reward" };

const POINT_TYPE_LABEL: Record<string, string> = {
  registrasi: "Bonus registrasi",
  belanja: "Poin belanja",
  penjualan: "Poin penjualan",
  redeem_diskon: "Tukar diskon",
  redeem_slot: "Tukar slot promosi",
  refund: "Pengembalian poin",
  penyesuaian_admin: "Penyesuaian admin",
};

export default async function CustomerRewardsPage() {
  const sessionUser = await requireUser("/customer/rewards");
  const user = findUserById(sessionUser.id);
  if (!user) return null;

  const points = user.points;
  const blocks = Math.floor(points / POINT_RULES.redeemBlockPoints);
  const discountValue = blocks * POINT_RULES.redeemBlockValue;
  const remainder = points % POINT_RULES.redeemBlockPoints;
  const progress = Math.round((remainder / POINT_RULES.redeemBlockPoints) * 100);
  const history = getPointHistory(user.id, 100);
  const isMitra = user.role === "mitra";
  const plan = getEffectivePlan(user);
  const limits = getPlanLimits(user);

  const rules = [
    {
      icon: ShoppingBag,
      title: "Belanja dapat poin",
      body: `Setiap pesanan selesai memberi Anda +${POINT_RULES.perPortionBuyer} poin per porsi. Poin masuk otomatis setelah pesanan berstatus Selesai.`,
      tone: "bg-primary-light text-primary-dark",
    },
    {
      icon: Ticket,
      title: "Tukar poin jadi diskon",
      body: `${POINT_RULES.redeemBlockPoints} poin = ${formatRupiah(POINT_RULES.redeemBlockValue)} diskon saat checkout. Diskon tidak dapat melebihi subtotal pesanan.`,
      tone: "bg-amber-100 text-amber-700",
    },
    {
      icon: Store,
      title: "Mitra juga dapat poin",
      body: `Setiap pesanan selesai memberi mitra +${POINT_RULES.perPortionMitra} poin per porsi, yang dapat ditukar menjadi slot promosi tambahan.`,
      tone: "bg-sky-100 text-sky-700",
    },
    {
      icon: UserPlus,
      title: "Bonus pendaftaran",
      body: `Pelanggan baru mendapat ${POINT_RULES.welcomeCustomer} poin, mitra baru mendapat ${POINT_RULES.welcomeMitra} poin.`,
      tone: "bg-violet-100 text-violet-700",
    },
  ];

  return (
    <div>
      <div className="mb-5">
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">Poin &amp; Reward</h1>
        <p className="mt-1 text-sm text-muted">Kumpulkan poin dari setiap transaksi dan tukarkan dengan diskon belanja atau slot promosi.</p>
      </div>

      {/* Ringkasan poin */}
      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <section className="rounded-3xl border border-line bg-surface p-6 shadow-[var(--shadow-soft)]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="flex items-center gap-2 text-sm font-medium text-muted">
                <Gift className="size-4 text-amber-500" /> Total Poin Anda
              </p>
              <p className="mt-2 font-display text-4xl font-extrabold tracking-tight text-ink">
                {formatNumber(points)} <span className="text-base font-bold text-muted">poin</span>
              </p>
            </div>
            <span className="grid size-12 place-items-center rounded-2xl bg-amber-100 text-amber-700">
              <Coins className="size-6" />
            </span>
          </div>
          <div className="mt-5 rounded-2xl bg-primary-soft p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-primary-dark">
                Setara diskon <span className="font-display text-lg font-extrabold">{formatRupiah(discountValue)}</span>
              </p>
              <span className="text-xs text-muted">{blocks} blok tukar tersedia</span>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-white">
              <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${progress}%` }} />
            </div>
            <p className="mt-2 text-xs text-muted">
              {remainder === 0 && blocks > 0
                ? "Poin Anda pas di kelipatan blok tukar. Gunakan saat checkout untuk potongan harga."
                : `Kurang ${POINT_RULES.redeemBlockPoints - remainder} poin lagi untuk mendapatkan 1 blok diskon ${formatRupiah(POINT_RULES.redeemBlockValue)} berikutnya.`}
            </p>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button asChild>
              <Link href="/explore">
                <ShoppingBag className="size-4" /> Belanja &amp; Kumpulkan Poin
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/customer/wallet">Lihat Dompet</Link>
            </Button>
          </div>
        </section>

        <section className="rounded-3xl border border-line bg-surface p-6 shadow-[var(--shadow-soft)]">
          {isMitra ? (
            <>
              <p className="flex items-center gap-2 text-sm font-medium text-muted">
                <Crown className="size-4 text-amber-500" /> Paket Mitra Anda
              </p>
              <p className="mt-2 font-display text-2xl font-extrabold tracking-tight text-ink">
                {plan === "go" ? "TerasGo" : plan === "plus" ? "TerasPlus" : "Reguler"}
              </p>
              <p className="mt-1 text-xs text-muted">
                {limits.canHighlight
                  ? `${limits.bannerSlots} slot promosi aktif · biaya admin ${formatRupiah(limits.adminFeePerPortion)}/porsi · TerasAI ${limits.aiDailyLimit}×/hari`
                  : `Biaya admin ${formatRupiah(limits.adminFeePerPortion)}/porsi · TerasAI ${limits.aiDailyLimit}×/hari · belum ada slot promosi`}
              </p>
              <div className="mt-4 rounded-2xl border border-line bg-background p-4 text-xs leading-relaxed text-muted">
                <p className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                  <Megaphone className="size-4 text-primary" /> Tukar poin jadi slot promosi
                </p>
                <p className="mt-1.5">
                  {POINT_RULES.bannerSlotCost} poin = 1 slot produk di banner utama. {POINT_RULES.extraPlusGoSlotCost} poin = 1 slot produk unggulan tambahan (khusus TerasPlus/TerasGo aktif).
                </p>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button asChild variant="secondary" size="sm">
                  <Link href="/mitra/promotions">Kelola Slot Promosi</Link>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <Link href="/mitra/membership">Langganan Mitra</Link>
                </Button>
              </div>
            </>
          ) : (
            <>
              <p className="flex items-center gap-2 text-sm font-medium text-muted">
                <Store className="size-4 text-primary" aria-hidden="true" /> Punya Usaha Sendiri?
              </p>
              <p className="mt-2 font-display text-2xl font-extrabold tracking-tight text-ink">Tumbuh bersama TerasUsaha</p>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">
                Daftarkan usaha Anda sebagai mitra dan dapatkan {POINT_RULES.welcomeMitra} poin bonus, halaman toko, serta paket TerasPlus/TerasGo untuk menjangkau lebih banyak pembeli.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button asChild>
                  <Link href="/register?role=mitra">
                    <Store className="size-4" /> Daftarkan Usaha
                  </Link>
                </Button>
                <Button asChild variant="outline">
                  <Link href="/stores">Lihat Toko Mitra</Link>
                </Button>
              </div>
            </>
          )}
        </section>
      </div>

      {/* Aturan poin */}
      <section className="mt-6">
        <h2 className="mb-3 font-display text-lg font-bold text-ink">Cara Mendapatkan &amp; Menukar Poin</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {rules.map((rule) => {
            const Icon = rule.icon;
            return (
              <div key={rule.title} className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)]">
                <div className="flex items-start gap-3">
                  <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", rule.tone)}>
                    <Icon className="size-5" />
                  </span>
                  <div>
                    <h3 className="font-display font-bold text-ink">{rule.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted">{rule.body}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Riwayat poin */}
      <section className="mt-6 rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)] sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
            <History className="size-5 text-primary" /> Riwayat Poin
          </h2>
          <Badge variant="outline">{history.length} catatan</Badge>
        </div>
        {history.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-line bg-background px-4 py-8 text-center text-sm text-muted">
            Belum ada riwayat poin. Selesaikan pesanan pertama Anda untuk mulai mengumpulkan poin.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-line">
            {history.map((tx) => {
              const incoming = tx.amount >= 0;
              return (
                <li key={tx.id} className="flex items-start gap-3 py-3">
                  <span
                    className={cn(
                      "mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg",
                      incoming ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700",
                    )}
                  >
                    {incoming ? <ArrowDownLeft className="size-4" /> : <ArrowUpRight className="size-4" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-ink">{POINT_TYPE_LABEL[tx.type] ?? tx.type}</p>
                    {tx.note ? <p className="mt-0.5 text-xs text-muted">{tx.note}</p> : null}
                    <p className="mt-0.5 text-[11px] text-muted">{formatDateTime(tx.createdAt)}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className={cn("text-sm font-bold", incoming ? "text-emerald-700" : "text-rose-700")}>
                      {incoming ? "+" : "−"}
                      {formatNumber(Math.abs(tx.amount))} poin
                    </p>
                    <p className="text-[11px] text-muted">Saldo {formatNumber(tx.balanceAfter)} poin</p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
