"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  AlertTriangle,
  Eye,
  EyeOff,
  Loader2,
  Megaphone,
  MegaphoneOff,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/shared/charts";
import { PageHeading } from "@/components/dashboard/dashboard-shell";
import { moderateProductAction } from "@/actions/admin.actions";
import { formatDate, formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";

type AdminProductRow = {
  id: string;
  name: string;
  imageUrl: string;
  categoryName: string;
  storeName: string;
  price: number;
  stock: number;
  status: string;
  isHighlighted: number;
  soldCount: number;
  createdAt: string;
};

type ModerationAction = "highlight" | "unhighlight" | "deactivate" | "activate" | "remove";

const STATUS_STYLE: Record<string, string> = {
  Tersedia: "border-emerald-200 bg-emerald-50 text-emerald-800",
  Habis: "border-amber-200 bg-amber-50 text-amber-800",
  Nonaktif: "border-slate-200 bg-slate-100 text-slate-600",
};

export function ProductsAdminClient({ products, initialQuery }: { products: AdminProductRow[]; initialQuery: string }) {
  const router = useRouter();
  const [q, setQ] = useState(initialQuery);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ action: ModerationAction; product: AdminProductRow } | null>(null);

  const highlightedCount = products.filter((p) => p.isHighlighted === 1).length;

  function applySearch(e: React.FormEvent) {
    e.preventDefault();
    const query = q.trim();
    router.push(query ? `/admin/products?q=${encodeURIComponent(query)}` : "/admin/products");
  }

  async function runAction(action: ModerationAction, product: AdminProductRow, closeConfirm = true) {
    setBusyId(product.id);
    try {
      const res = await moderateProductAction({ productId: product.id, action });
      if (!res.ok) {
        toast.error(res.error ?? "Tindakan moderasi gagal.");
        return;
      }
      toast.success(res.message ?? "Tindakan moderasi berhasil.");
      if (closeConfirm) setConfirm(null);
      router.refresh();
    } catch {
      toast.error("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setBusyId(null);
    }
  }

  const confirmCopy: Record<ModerationAction, { title: string; description: string; button: string }> = {
    highlight: {
      title: "Promosikan produk ini?",
      description: "Produk akan ditampilkan di banner utama beranda tanpa batas slot paket (tindakan admin). Tercatat di audit log.",
      button: "Ya, promosikan",
    },
    unhighlight: {
      title: "Cabut promosi produk?",
      description: "Produk tidak lagi tampil di banner utama beranda. Mitra tetap dapat mempromosikannya kembali bila memiliki slot.",
      button: "Ya, cabut promosi",
    },
    deactivate: {
      title: "Nonaktifkan produk?",
      description: "Produk disembunyikan dari katalog dan dihapus dari keranjang pelanggan. Riwayat pesanan lama tetap tersimpan.",
      button: "Ya, nonaktifkan",
    },
    activate: {
      title: "Aktifkan kembali produk?",
      description: "Produk akan tampil di katalog dengan status Tersedia (bila stok > 0) atau Habis (bila stok 0).",
      button: "Ya, aktifkan",
    },
    remove: {
      title: "Hapus produk dari katalog?",
      description: "Produk akan di-soft delete: hilang dari katalog & keranjang, namun riwayat pesanan dan laporan tetap utuh. Tercatat di audit log.",
      button: "Ya, hapus produk",
    },
  };

  return (
    <div>
      <PageHeading
        title="Moderasi Produk"
        description="Cari produk dari seluruh mitra, cabut atau beri promosi banner, nonaktifkan, atau hapus produk yang melanggar ketentuan."
        actions={
          <Badge variant="accent">
            <Megaphone className="size-3" /> {highlightedCount} produk dipromosikan
          </Badge>
        }
      />

      <form onSubmit={applySearch} className="mb-4 flex flex-col gap-2.5 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari nama produk, kategori, atau nama toko…"
            className="pl-9"
            aria-label="Cari produk"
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
                router.push("/admin/products");
              }}
            >
              Reset
            </Button>
          ) : null}
        </div>
      </form>

      {products.length === 0 ? (
        <EmptyState
          title="Produk tidak ditemukan"
          description={initialQuery ? "Coba kata kunci lain." : "Belum ada produk yang ditambahkan mitra."}
        />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {products.map((p) => {
            const busy = busyId === p.id;
            const inactive = p.status === "Nonaktif";
            const highlighted = p.isHighlighted === 1;
            return (
              <li key={p.id} className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-soft)]">
                <div className="flex gap-3 p-4">
                  <img
                    src={p.imageUrl || "/images/placeholder-food.svg"}
                    alt={p.name}
                    className="size-20 shrink-0 rounded-xl border border-line object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={cn("rounded-full border px-2 py-0.5 text-[10px] font-semibold", STATUS_STYLE[p.status] ?? STATUS_STYLE.Nonaktif)}>
                        {p.status}
                      </span>
                      {highlighted ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                          <Megaphone className="size-2.5" /> Banner
                        </span>
                      ) : null}
                    </div>
                    <h2 className="mt-1 line-clamp-2 font-display font-bold leading-snug text-ink">{p.name}</h2>
                    <p className="mt-0.5 truncate text-xs text-muted">
                      {p.storeName} · {p.categoryName}
                    </p>
                    <p className="mt-1 text-sm font-bold text-primary">{formatRupiah(p.price)}</p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 border-t border-line bg-background/50 px-4 py-2.5 text-xs">
                  <div>
                    <p className="text-[10px] text-muted">Stok</p>
                    <p className={cn("font-bold", p.stock === 0 ? "text-red-600" : "text-ink")}>{p.stock} porsi</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-muted">Terjual</p>
                    <p className="font-bold text-ink">{p.soldCount} porsi</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-muted">Dibuat</p>
                    <p className="font-semibold text-ink">{formatDate(p.createdAt)}</p>
                  </div>
                </div>

                <div className="mt-auto flex flex-wrap gap-2 border-t border-line px-4 py-3">
                  {highlighted ? (
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => setConfirm({ action: "unhighlight", product: p })}>
                      <MegaphoneOff className="size-3.5" /> Cabut Promosi
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="accent"
                      disabled={busy || inactive}
                      title={inactive ? "Aktifkan produk terlebih dahulu" : undefined}
                      onClick={() => setConfirm({ action: "highlight", product: p })}
                    >
                      <Megaphone className="size-3.5" /> Promosikan
                    </Button>
                  )}
                  {inactive ? (
                    <Button size="sm" variant="secondary" disabled={busy} onClick={() => void runAction("activate", p, false)}>
                      {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Eye className="size-3.5" />} Aktifkan
                    </Button>
                  ) : (
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => setConfirm({ action: "deactivate", product: p })}>
                      <EyeOff className="size-3.5" /> Nonaktifkan
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="danger-outline"
                    className="ml-auto"
                    disabled={busy}
                    onClick={() => setConfirm({ action: "remove", product: p })}
                  >
                    <Trash2 className="size-3.5" /> Hapus
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Dialog open={Boolean(confirm)} onOpenChange={(open) => { if (!open && busyId === null) setConfirm(null); }}>
        <DialogContent className="max-w-md">
          {confirm ? (
            <>
              <DialogHeader>
                <DialogTitle>{confirmCopy[confirm.action].title}</DialogTitle>
                <DialogDescription>
                  <strong>{confirm.product.name}</strong> · {confirm.product.storeName}. {confirmCopy[confirm.action].description}
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button variant="outline" onClick={() => setConfirm(null)} disabled={busyId !== null}>
                  Batal
                </Button>
                <Button
                  variant={confirm.action === "remove" || confirm.action === "deactivate" ? "danger" : "default"}
                  onClick={() => void runAction(confirm.action, confirm.product)}
                  disabled={busyId !== null}
                >
                  {busyId !== null ? <Loader2 className="size-4 animate-spin" /> : <AlertTriangle className="size-4" />}
                  {busyId !== null ? "Memproses…" : confirmCopy[confirm.action].button}
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
