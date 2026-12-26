"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Coins,
  Crown,
  Gift,
  Info,
  Loader2,
  Megaphone,
  Plus,
  Ticket,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/shared/charts";
import { PageHeading } from "@/components/dashboard/dashboard-shell";
import { redeemSlotAction, toggleProductHighlightAction } from "@/actions/mitra.actions";
import { BUSINESS } from "@/config/business";
import { formatDate, formatNumber, formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";

type PromoProduct = {
  id: string;
  name: string;
  imageUrl: string;
  categoryName: string;
  price: number;
  stock: number;
  status: string;
  isHighlighted: boolean;
  promotionExpiresAt: string | null;
};

const PLAN_LABEL: Record<string, string> = { reguler: "Reguler", plus: "TerasPlus", go: "TerasGo" };

export function PromotionsClient({
  plan,
  canHighlight,
  bannerSlots,
  baseBannerSlots,
  bonusBannerSlots,
  bonusPlusGoSlots,
  aiDailyLimit,
  adminFeePerPortion,
  points,
  costs,
  products,
}: {
  plan: string;
  canHighlight: boolean;
  bannerSlots: number;
  baseBannerSlots: number;
  bonusBannerSlots: number;
  bonusPlusGoSlots: number;
  aiDailyLimit: number;
  adminFeePerPortion: number;
  points: number;
  costs: { banner: number; plusgo: number };
  products: PromoProduct[];
}) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [redeemKind, setRedeemKind] = useState<"banner" | "plusgo" | null>(null);
  const [redeeming, setRedeeming] = useState(false);

  const highlightedCount = products.filter((p) => p.isHighlighted).length;
  const slotsLeft = Math.max(0, bannerSlots - highlightedCount);
  const redeemOptions = [
    {
      kind: "banner" as const,
      title: "Slot Banner Tambahan",
      cost: costs.banner,
      desc: "Menambah 1 slot produk yang tampil di banner utama beranda selama paket Anda aktif.",
    },
    {
      kind: "plusgo" as const,
      title: "Slot Produk Unggulan Tambahan",
      cost: costs.plusgo,
      desc: "Menambah 1 slot produk unggulan (highlight) khusus mitra TerasPlus/TerasGo aktif.",
    },
  ];
  const activeOption = redeemOptions.find((o) => o.kind === redeemKind) ?? null;

  async function toggle(p: PromoProduct, next: boolean) {
    setBusyId(p.id);
    try {
      const res = await toggleProductHighlightAction({ productId: p.id, highlight: next });
      if (!res.ok) {
        toast.error(res.error ?? "Gagal mengubah promosi produk.");
        return;
      }
      toast.success(res.message ?? "Promosi produk diperbarui.");
      router.refresh();
    } catch {
      toast.error("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setBusyId(null);
    }
  }

  async function confirmRedeem() {
    if (!redeemKind) return;
    setRedeeming(true);
    try {
      const res = await redeemSlotAction({ kind: redeemKind });
      if (!res.ok) {
        toast.error(res.error ?? "Gagal menukar poin.");
        return;
      }
      toast.success(res.message ?? "Slot tambahan berhasil diaktifkan.");
      setRedeemKind(null);
      router.refresh();
    } catch {
      toast.error("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setRedeeming(false);
    }
  }

  return (
    <div>
      <PageHeading
        title="Promosi & Slot"
        description="Promosikan produk unggulan Anda ke banner utama beranda dan kelola slot promosi dengan poin."
        actions={
          <>
            <Badge variant={canHighlight ? "default" : "muted"}>
              <Crown className="size-3" /> {PLAN_LABEL[plan] ?? plan}
            </Badge>
            <Button asChild variant="outline" size="sm">
              <Link href="/mitra/membership">Kelola Langganan</Link>
            </Button>
          </>
        }
      />

      {/* Ringkasan slot */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-line bg-surface p-4 shadow-[var(--shadow-soft)] sm:p-5">
          <p className="text-xs font-medium text-muted">Slot Promosi Terpakai</p>
          <p className="mt-1.5 font-display text-2xl font-extrabold text-ink">
            {highlightedCount}
            <span className="text-base font-bold text-muted"> / {bannerSlots}</span>
          </p>
          <p className="mt-1 text-[11px] leading-snug text-muted">
            {canHighlight
              ? `${slotsLeft} slot masih kosong · dasar ${baseBannerSlots} + bonus ${bonusBannerSlots + bonusPlusGoSlots}`
              : "Paket Reguler tidak memiliki slot promosi."}
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-4 shadow-[var(--shadow-soft)] sm:p-5">
          <p className="text-xs font-medium text-muted">Poin Mitra Anda</p>
          <p className="mt-1.5 font-display text-2xl font-extrabold text-amber-700">{formatNumber(points)} poin</p>
          <p className="mt-1 text-[11px] leading-snug text-muted">Dapat ditukar menjadi slot promosi tambahan.</p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-4 shadow-[var(--shadow-soft)] sm:p-5">
          <p className="text-xs font-medium text-muted">Biaya Admin Paket</p>
          <p className="mt-1.5 font-display text-2xl font-extrabold text-ink">{formatRupiah(adminFeePerPortion)}</p>
          <p className="mt-1 text-[11px] leading-snug text-muted">Per porsi terjual (pelaporan, bukan potongan otomatis).</p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-4 shadow-[var(--shadow-soft)] sm:p-5">
          <p className="text-xs font-medium text-muted">Kuota TerasAI</p>
          <p className="mt-1.5 font-display text-2xl font-extrabold text-ink">{aiDailyLimit}× / hari</p>
          <p className="mt-1 text-[11px] leading-snug text-muted">Rekomendasi menu & ide resep untuk pembeli.</p>
        </div>
      </div>

      {!canHighlight ? (
        <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-4 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-start gap-2.5">
            <Crown className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <span>
              Promosi produk di banner utama hanya tersedia untuk mitra dengan paket <strong>Plus</strong> atau <strong>Go</strong> yang masih aktif. Saat ini Anda berada di paket Reguler.
            </span>
          </p>
          <Button asChild size="sm" variant="accent" className="shrink-0">
            <Link href="/mitra/membership">Lihat Paket TerasPlus &amp; TerasGo</Link>
          </Button>
        </div>
      ) : null}

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.5fr_1fr] lg:items-start">
        {/* Daftar produk */}
        <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 font-display font-bold text-ink">
                <Megaphone className="size-4 text-primary" /> Pilih Produk untuk Dipromosikan
              </h2>
              <p className="mt-0.5 text-xs text-muted">Aktifkan sakelar untuk menampilkan produk di banner utama selama paket Anda aktif.</p>
            </div>
            <Badge variant="outline">{highlightedCount}/{bannerSlots} slot</Badge>
          </div>

          {products.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                title="Belum ada produk"
                description="Tambahkan produk terlebih dahulu sebelum mempromosikannya."
                action={
                  <Button asChild size="sm">
                    <Link href="/mitra/products?new=1">
                      <Plus className="size-4" /> Tambah Produk
                    </Link>
                  </Button>
                }
              />
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-line">
              {products.map((p) => {
                const inactive = p.status === "Nonaktif";
                const slotFull = !p.isHighlighted && highlightedCount >= bannerSlots;
                const disabled = busyId === p.id || inactive || (!p.isHighlighted && (!canHighlight || slotFull));
                return (
                  <li key={p.id} className="flex items-center gap-3 py-3.5">
                    <img src={p.imageUrl || "/images/placeholder-food.svg"} alt="" className="size-14 shrink-0 rounded-xl object-cover" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink">{p.name}</p>
                      <p className="mt-0.5 text-xs text-muted">
                        {p.categoryName} · {formatRupiah(p.price)} · stok {p.stock}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span
                          className={cn(
                            "rounded-full border px-2 py-0.5 text-[10px] font-semibold",
                            p.status === "Tersedia"
                              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                              : p.status === "Habis"
                                ? "border-amber-200 bg-amber-50 text-amber-800"
                                : "border-slate-200 bg-slate-100 text-slate-600",
                          )}
                        >
                          {p.status}
                        </span>
                        {p.isHighlighted ? (
                          <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                            Tayang di banner{p.promotionExpiresAt ? ` · s/d ${formatDate(p.promotionExpiresAt)}` : ""}
                          </span>
                        ) : null}
                        {inactive ? <span className="text-[10px] text-muted">Aktifkan produk agar bisa dipromosikan.</span> : null}
                        {!inactive && !canHighlight ? <span className="text-[10px] text-muted">Perlu paket TerasPlus/TerasGo.</span> : null}
                        {!inactive && canHighlight && slotFull ? <span className="text-[10px] text-muted">Slot penuh. Hentikan promosi lain atau tukar poin.</span> : null}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {busyId === p.id ? <Loader2 className="size-4 animate-spin text-muted" /> : null}
                      <Switch
                        checked={p.isHighlighted}
                        onCheckedChange={(checked) => void toggle(p, checked)}
                        disabled={disabled}
                        aria-label={`Promosikan ${p.name}`}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="mt-3 flex items-start gap-1.5 rounded-xl bg-background px-3.5 py-2.5 text-[11px] leading-relaxed text-muted">
            <Info className="mt-0.5 size-3.5 shrink-0 text-primary" />
            Promosi otomatis berakhir saat masa aktif paket habis. Produk yang stoknya habis tetap tampil, namun sebaiknya hentikan promosinya agar pembeli tidak kecewa.
          </p>
        </section>

        {/* Tukar poin */}
        <aside className="space-y-4">
          <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)]">
            <h2 className="flex items-center gap-2 font-display font-bold text-ink">
              <Gift className="size-4 text-primary" /> Tukar Poin Jadi Slot Tambahan
            </h2>
            <p className="mt-0.5 text-xs text-muted">Poin didapat dari setiap pesanan selesai (+10 poin per porsi).</p>
            <div className="mt-4 space-y-3">
              {redeemOptions.map((opt) => {
                const affordable = points >= opt.cost;
                const disabled = !canHighlight || !affordable;
                return (
                  <div key={opt.kind} className="rounded-2xl border border-line bg-background p-4">
                    <div className="flex items-start justify-between gap-2">
                      <p className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                        <Ticket className="size-4 text-primary" /> {opt.title}
                      </p>
                      <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">{opt.cost} poin</span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted">{opt.desc}</p>
                    <Button
                      size="sm"
                      variant={disabled ? "outline" : "default"}
                      className="mt-3 w-full"
                      disabled={disabled}
                      onClick={() => setRedeemKind(opt.kind)}
                    >
                      <Coins className="size-3.5" />
                      {!canHighlight ? "Khusus Paket TerasPlus/TerasGo" : !affordable ? `Kurang ${opt.cost - points} poin` : "Tukar Poin Sekarang"}
                    </Button>
                  </div>
                );
              })}
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-muted">
              Poin saat ini: <strong className="text-ink">{formatNumber(points)} poin</strong>. Slot bonus ({bonusBannerSlots + bonusPlusGoSlots}) tetap berlaku selama paket TerasPlus/TerasGo Anda aktif.
            </p>
          </section>

          <section className="rounded-2xl border border-line bg-primary-soft p-5">
            <h2 className="font-display font-bold text-primary-dark">Butuh lebih banyak slot?</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-primary-dark">
              Paket TerasGo memberi {BUSINESS.plans.go.bannerSlots} slot banner bawaan, biaya admin termurah {formatRupiah(BUSINESS.plans.go.adminFeePerPortion)}/porsi, dan kuota AI {BUSINESS.plans.go.aiDailyLimit}×/hari. Upgrade dari TerasPlus aktif hanya {formatRupiah(BUSINESS.plans.go.upgradeFromPlusPrice)}.
            </p>
            <Button asChild size="sm" variant="secondary" className="mt-3">
              <Link href="/mitra/membership">Lihat Paket Langganan</Link>
            </Button>
          </section>
        </aside>
      </div>

      {/* Konfirmasi tukar poin */}
      <Dialog open={Boolean(redeemKind)} onOpenChange={(o) => { if (!o && !redeeming) setRedeemKind(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Tukar {activeOption?.cost} poin?</DialogTitle>
            <DialogDescription>
              {activeOption?.title}: {activeOption?.desc} Poin akan langsung dipotong dari akun Anda dan slot tambahan aktif segera.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRedeemKind(null)} disabled={redeeming}>
              Batal
            </Button>
            <Button onClick={() => void confirmRedeem()} disabled={redeeming}>
              {redeeming ? <Loader2 className="size-4 animate-spin" /> : <Ticket className="size-4" />}
              {redeeming ? "Memproses…" : `Ya, tukar ${activeOption?.cost} poin`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
