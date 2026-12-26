"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  ArrowLeft,
  BadgeCheck,
  Check,
  Gift,
  Loader2,
  MapPin,
  ShieldCheck,
  ShoppingBag,
  Store,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { ImageUpload } from "@/components/shared/image-upload";
import { useCartStore, cartSubtotal } from "@/stores/cart-store";
import { checkoutAction } from "@/actions/order.actions";
import { formatRupiah, formatNumber } from "@/lib/format";
import { BUSINESS, POINT_RULES, maxRedeemBlocks } from "@/config/business";

type CheckoutUser = {
  id: string;
  name: string;
  phone: string;
  address: string;
  balance: number;
  points: number;
};

export function CheckoutClient({ user }: { user: CheckoutUser }) {
  const router = useRouter();
  const items = useCartStore((s) => s.items);
  const replaceItems = useCartStore((s) => s.replaceItems);
  const hydrated = useCartStore((s) => s.hydrated);
  const [redeemBlocks, setRedeemBlocks] = useState(0);
  const [method, setMethod] = useState<"saldo" | "transfer">(user.balance > 0 ? "saldo" : "transfer");
  const [proofUrl, setProofUrl] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const subtotal = cartSubtotal(items);
  const maxBlocks = useMemo(() => maxRedeemBlocks(user.points, subtotal), [user.points, subtotal]);
  const blocks = Math.min(redeemBlocks, maxBlocks);
  const discount = blocks * POINT_RULES.redeemBlockValue;
  const total = Math.max(0, subtotal - discount);
  const pointsUsed = blocks * POINT_RULES.redeemBlockPoints;
  const groups = useMemo(() => {
    const map = new Map<string, { storeId: string; storeName: string; storeOpen: boolean; items: typeof items; subtotal: number }>();
    for (const item of items) {
      let g = map.get(item.storeId);
      if (!g) {
        g = { storeId: item.storeId, storeName: item.storeName, storeOpen: item.storeOpen, items: [], subtotal: 0 };
        map.set(item.storeId, g);
      }
      g.items.push(item);
      g.subtotal += item.price * item.qty;
    }
    return [...map.values()];
  }, [items]);

  const hasClosedStore = items.some((i) => !i.storeOpen);
  const saldoEnough = user.balance >= total;
  const canSubmit = items.length > 0 && !hasClosedStore && !(method === "saldo" && !saldoEnough) && (!user.phone || !user.address ? false : true);

  async function submit() {
    setError("");
    if (items.length === 0) return;
    if (hasClosedStore) {
      setError("Ada produk dari toko yang sedang tutup. Hapus produk tersebut dari keranjang terlebih dahulu.");
      return;
    }
    if (method === "saldo" && !saldoEnough) {
      setError("Saldo TerasPay Anda tidak mencukupi. Isi saldo TerasPay atau pilih transfer/QRIS manual.");
      return;
    }
    if (!user.phone || !user.address) {
      setError("Lengkapi nomor WhatsApp dan alamat pengiriman di halaman onboarding terlebih dahulu.");
      return;
    }
    setLoading(true);
    try {
      const res = await checkoutAction({
        items: items.map((i) => ({ productId: i.productId, qty: i.qty })),
        redeemBlocks: blocks,
        paymentMethod: method,
        proofUrl: method === "transfer" && proofUrl ? proofUrl : null,
        note: note.trim() || null,
      });
      if (!res.ok || !res.data) {
        setError(res.error ?? "Checkout gagal.");
        toast.error(res.error ?? "Checkout gagal.");
        return;
      }
      replaceItems([]);
      const orders = res.data.orders;
      toast.success(res.message ?? "Pesanan berhasil dibuat.");
      if (orders.length === 1) {
        router.push(`/customer/orders/${orders[0].id}?baru=1`);
      } else {
        router.push(`/customer/orders?baru=1`);
      }
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server. Pesanan belum dibuat.");
    } finally {
      setLoading(false);
    }
  }

  if (hydrated && items.length === 0) {
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-dashed border-line bg-surface p-10 text-center">
        <div className="mx-auto grid size-16 place-items-center rounded-2xl bg-primary-light text-primary"><ShoppingBag className="size-7" /></div>
        <h1 className="mt-4 font-display text-2xl font-extrabold text-ink">Keranjang masih kosong</h1>
        <p className="mt-2 text-sm text-muted">Tambahkan produk dari katalog terlebih dahulu, lalu kembali ke halaman checkout ini.</p>
        <Button asChild size="lg" className="mt-5"><Link href="/explore">Jelajahi Produk</Link></Button>
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_380px] lg:items-start">
      <div className="space-y-5">
        {/* Alamat */}
        <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 font-display font-bold text-ink"><MapPin className="size-4 text-primary" /> Alamat Pengiriman</h2>
              <p className="mt-2 text-sm font-semibold text-ink">{user.name} Â· {user.phone || "Nomor belum diisi"}</p>
              <p className="mt-1 text-sm leading-relaxed text-muted">{user.address || "Alamat belum diisi."}</p>
            </div>
            <Button asChild variant="outline" size="sm"><Link href="/customer/profile">Ubah</Link></Button>
          </div>
          {!user.phone || !user.address ? (
            <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              Nomor WhatsApp dan alamat wajib lengkap sebelum checkout. <Link href="/onboarding" className="font-semibold underline">Lengkapi sekarang</Link>.
            </p>
          ) : null}
        </section>

        {/* Item per toko */}
        {groups.map((g) => (
          <section key={g.storeId} className="overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-soft)]">
            <div className="flex items-center justify-between gap-2 border-b border-line bg-background/60 px-5 py-3">
              <p className="flex items-center gap-2 text-sm font-bold text-ink"><Store className="size-4 text-primary" /> {g.storeName}</p>
              <span className="text-xs text-muted">{g.items.length} produk</span>
            </div>
            <ul className="divide-y divide-line px-5">
              {g.items.map((item) => (
                <li key={item.productId} className="flex items-center gap-3 py-3.5">
                  <img src={item.image || "/images/placeholder-food.svg"} alt="" className="size-14 shrink-0 rounded-xl object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">{item.name}</p>
                    <p className="mt-0.5 text-xs text-muted">{formatRupiah(item.price)} Ã— {item.qty} porsi</p>
                  </div>
                  <span className="shrink-0 text-sm font-bold text-ink">{formatRupiah(item.price * item.qty)}</span>
                </li>
              ))}
            </ul>
            {!g.storeOpen ? <p className="bg-red-50 px-5 py-2 text-xs text-red-700">Toko ini sedang tutup. Hapus produknya dari keranjang untuk melanjutkan.</p> : null}
          </section>
        ))}

        {/* Metode pembayaran */}
        <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)]">
          <h2 className="flex items-center gap-2 font-display font-bold text-ink"><Wallet className="size-4 text-primary" /> Metode Pembayaran</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setMethod("saldo")}
              className={`rounded-2xl border p-4 text-left transition ${method === "saldo" ? "border-primary bg-primary-soft ring-2 ring-primary/15" : "border-line hover:border-primary/30"}`}
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 font-semibold text-ink"><Wallet className="size-4 text-primary" /> TerasPay</span>
                {method === "saldo" ? <Check className="size-4 text-primary" /> : null}
              </div>
              <p className="mt-1.5 text-xs text-muted">Saldo Anda: <span className="font-semibold text-ink">{formatRupiah(user.balance)}</span></p>
              <p className={`mt-1 text-xs font-medium ${saldoEnough ? "text-emerald-700" : "text-red-600"}`}>
                {saldoEnough ? "Cukup untuk pesanan ini. Langsung diproses." : `Kurang ${formatRupiah(Math.max(0, total - user.balance))}.`}
              </p>
            </button>
            <button
              type="button"
              onClick={() => setMethod("transfer")}
              className={`rounded-2xl border p-4 text-left transition ${method === "transfer" ? "border-primary bg-primary-soft ring-2 ring-primary/15" : "border-line hover:border-primary/30"}`}
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 font-semibold text-ink"><BadgeCheck className="size-4 text-primary" /> Transfer / QRIS Manual</span>
                {method === "transfer" ? <Check className="size-4 text-primary" /> : null}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-muted">Transfer ke rekening/QRIS mitra, lalu unggah bukti. Diverifikasi manual oleh mitra.</p>
            </button>
          </div>
          {method === "transfer" ? (
            <div className="mt-4 rounded-2xl border border-line bg-background p-4">
              <p className="text-sm font-semibold text-ink">Unggah bukti pembayaran <span className="font-normal text-muted">(opsional sekarang)</span></p>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Anda dapat langsung mengunggah bukti di sini agar pesanan masuk status <strong>Menunggu Verifikasi</strong>. Jika belum, selesaikan pembayaran dan unggah bukti dari halaman detail pesanan dalam <strong>{BUSINESS.orderExpiryMinutes} menit</strong> sebelum dibatalkan otomatis.
              </p>
              <div className="mt-3 max-w-sm">
                <ImageUpload value={proofUrl} onChange={setProofUrl} folder="proofs" aspect="aspect-[4/3]" label="Pilih foto bukti transfer" hint="JPG/PNG/WebP, dikompresi otomatis sebelum diunggah." />
              </div>
            </div>
          ) : null}
          <div className="mt-4">
            <label htmlFor="checkout-note" className="mb-1.5 block text-sm font-medium text-ink">Catatan untuk mitra <span className="font-normal text-muted">(opsional)</span></label>
            <Textarea id="checkout-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} rows={2} placeholder="Contoh: tidak pedas, tanpa acar, titip ke pos satpam." />
          </div>
        </section>
      </div>

      {/* Ringkasan */}
      <aside className="space-y-4 lg:sticky lg:top-24">
        <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)]">
          <h2 className="font-display text-lg font-bold text-ink">Ringkasan Pesanan</h2>
          <dl className="mt-4 space-y-2.5 text-sm">
            <div className="flex justify-between"><dt className="text-muted">Subtotal ({items.reduce((s, i) => s + i.qty, 0)} porsi)</dt><dd className="font-semibold">{formatRupiah(subtotal)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Diskon poin</dt><dd className="font-semibold text-primary">âˆ’ {formatRupiah(discount)}</dd></div>
            <div className="flex justify-between border-t border-line pt-2.5 text-base"><dt className="font-bold text-ink">Total Bayar</dt><dd className="font-display text-xl font-extrabold text-primary">{formatRupiah(total)}</dd></div>
          </dl>

          <div className="mt-4 rounded-2xl bg-primary-soft p-3.5">
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-sm font-semibold text-primary-dark"><Gift className="size-4" /> Tukar Poin</p>
              <span className="text-xs text-muted">Poin Anda: {formatNumber(user.points)}</span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">
              {POINT_RULES.redeemBlockPoints} poin = {formatRupiah(POINT_RULES.redeemBlockValue)} diskon. Maksimal {maxBlocks} blok untuk pesanan ini (diskon tidak melebihi subtotal).
            </p>
            {maxBlocks > 0 ? (
              <div className="mt-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center rounded-xl border border-line bg-surface">
                  <button type="button" aria-label="Kurangi blok poin" onClick={() => setRedeemBlocks((b) => Math.max(0, Math.min(b, maxBlocks) - 1))} className="grid size-9 place-items-center text-muted hover:text-primary">âˆ’</button>
                  <span className="w-8 text-center text-sm font-bold">{blocks}</span>
                  <button type="button" aria-label="Tambah blok poin" onClick={() => setRedeemBlocks((b) => Math.min(maxBlocks, b + 1))} className="grid size-9 place-items-center text-muted hover:text-primary">+</button>
                </div>
                <span className="text-xs font-semibold text-primary-dark">{pointsUsed} poin â†’ hemat {formatRupiah(discount)}</span>
              </div>
            ) : (
              <p className="mt-2 text-xs text-muted">Belum cukup poin untuk menukar diskon pada pesanan ini (butuh minimal {POINT_RULES.redeemBlockPoints} poin & subtotal {formatRupiah(POINT_RULES.redeemBlockValue)}).</p>
            )}
          </div>

          {error ? <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs leading-relaxed text-red-700">{error}</div> : null}

          <Button size="lg" className="mt-4 w-full" disabled={!canSubmit || loading || !hydrated} onClick={() => void submit()}>
            {loading ? <Loader2 className="size-4 animate-spin" /> : <ShieldCheck className="size-4" />}
            {loading ? "Memproses pesananâ€¦" : method === "saldo" ? `Bayar dengan TerasPay Â· ${formatRupiah(total)}` : "Buat Pesanan & Bayar Transfer"}
          </Button>
          {method === "saldo" && !saldoEnough ? (
            <Button asChild variant="outline" className="mt-2 w-full"><Link href="/customer/wallet">Isi TerasPay dulu</Link></Button>
          ) : null}
          <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-muted">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-primary" />
            Harga, stok, dan diskon dihitung ulang secara atomik di server saat Anda menekan tombol. Bila stok habis atau saldo TerasPay kurang, tidak ada perubahan yang tersimpan.
          </p>
          {groups.length > 1 ? (
            <p className="mt-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-800">Keranjang berisi {groups.length} toko, sehingga akan dibuat {groups.length} pesanan terpisah.</p>
          ) : null}
        </section>
        <Button asChild variant="ghost" className="w-full"><Link href="/explore"><ArrowLeft className="size-4" /> Lanjut belanja</Link></Button>
      </aside>
    </div>
  );
}

