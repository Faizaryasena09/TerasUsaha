"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Crown,
  Loader2,
  Megaphone,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { RupiahInput } from "@/components/ui/rupiah-input";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ImageUpload } from "@/components/shared/image-upload";
import { EmptyState } from "@/components/shared/charts";
import { PageHeading } from "@/components/dashboard/dashboard-shell";
import { deleteProductAction, saveProductAction, toggleProductHighlightAction } from "@/actions/mitra.actions";
import { formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { MitraProduct } from "@/services/mitra.service";

type CategoryOption = { id: string; name: string };

const STATUS_STYLE: Record<string, string> = {
  Tersedia: "border-emerald-200 bg-emerald-50 text-emerald-800",
  Habis: "border-amber-200 bg-amber-50 text-amber-800",
  Nonaktif: "border-slate-200 bg-slate-100 text-slate-600",
};

const PLAN_LABEL: Record<string, string> = { reguler: "Reguler", plus: "Plus", go: "Go" };

export function ProductsManager({
  products,
  categories,
  plan,
  canHighlight,
  bannerSlots,
  openNew,
}: {
  products: MitraProduct[];
  categories: CategoryOption[];
  plan: string;
  canHighlight: boolean;
  bannerSlots: number;
  openNew: boolean;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");

  const [formOpen, setFormOpen] = useState(openNew && products.length >= 0);
  const [editing, setEditing] = useState<MitraProduct | null>(null);
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("");
  const [status, setStatus] = useState<"" | "Tersedia" | "Habis" | "Nonaktif">("");
  const [description, setDescription] = useState("");
  const [keywords, setKeywords] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const [deleteTarget, setDeleteTarget] = useState<MitraProduct | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const highlightedCount = products.filter((p) => p.isHighlighted).length;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => `${p.name} ${p.categoryName} ${p.keywords ?? ""}`.toLowerCase().includes(q));
  }, [products, query]);

  function openAdd() {
    setEditing(null);
    setName("");
    setCategoryId(categories[0]?.id ?? "");
    setPrice("");
    setStock("");
    setStatus("");
    setDescription("");
    setKeywords("");
    setImageUrl("");
    setFormError("");
    setFormOpen(true);
  }

  function openEdit(p: MitraProduct) {
    setEditing(p);
    setName(p.name);
    setCategoryId(p.categoryId);
    setPrice(String(p.price));
    setStock(String(p.stock));
    setStatus(p.status === "Nonaktif" ? "Nonaktif" : "");
    setDescription(p.description);
    setKeywords(p.keywords ?? "");
    setImageUrl(p.imageUrl);
    setFormError("");
    setFormOpen(true);
  }

  async function submitForm(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    const priceNum = Number(price);
    const stockNum = Number(stock);
    if (name.trim().length < 2) {
      setFormError("Nama produk minimal 2 karakter.");
      return;
    }
    if (!categoryId) {
      setFormError("Pilih kategori produk.");
      return;
    }
    if (!Number.isFinite(priceNum) || priceNum < 0 || !Number.isInteger(priceNum)) {
      setFormError("Harga harus berupa angka bulat dan tidak negatif.");
      return;
    }
    if (!Number.isFinite(stockNum) || stockNum < 0 || !Number.isInteger(stockNum)) {
      setFormError("Stok harus berupa angka bulat dan tidak negatif.");
      return;
    }
    setSaving(true);
    try {
      const res = await saveProductAction({
        id: editing?.id ?? null,
        name: name.trim(),
        categoryId,
        price: priceNum,
        stock: stockNum,
        status: status || undefined,
        description: description.trim(),
        keywords: keywords.trim(),
        imageUrl,
      });
      if (!res.ok) {
        setFormError(res.error ?? "Gagal menyimpan produk.");
        toast.error(res.error ?? "Gagal menyimpan produk.");
        return;
      }
      toast.success(res.message ?? "Produk berhasil disimpan.");
      setFormOpen(false);
      router.refresh();
    } catch {
      setFormError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await deleteProductAction({ productId: deleteTarget.id });
      if (!res.ok) {
        toast.error(res.error ?? "Gagal menghapus produk.");
        return;
      }
      toast.success(res.message ?? "Produk dihapus dari katalog.");
      setDeleteTarget(null);
      router.refresh();
    } catch {
      toast.error("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setDeleting(false);
    }
  }

  async function toggleHighlight(p: MitraProduct) {
    setTogglingId(p.id);
    try {
      const res = await toggleProductHighlightAction({ productId: p.id, highlight: !p.isHighlighted });
      if (!res.ok) {
        toast.error(res.error ?? "Gagal mengubah promosi produk.");
        return;
      }
      toast.success(res.message ?? "Promosi produk diperbarui.");
      router.refresh();
    } catch {
      toast.error("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setTogglingId(null);
    }
  }

  return (
    <div>
      <PageHeading
        title="Kelola Produk"
        description="Tambah, ubah, atur stok, dan promosikan produk Anda. Produk dengan stok 0 otomatis berstatus Habis."
        actions={
          <>
            <Badge variant={canHighlight ? "default" : "muted"}>
              <Crown className="size-3" /> Paket {PLAN_LABEL[plan] ?? plan}
            </Badge>
            <Button onClick={openAdd}>
              <Plus className="size-4" /> Tambah Produk
            </Button>
          </>
        }
      />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari nama atau kategori produk…" className="pl-9" aria-label="Cari produk" />
        </div>
        <p className="text-xs text-muted">
          {canHighlight
            ? `Slot promosi terpakai: ${highlightedCount}/${bannerSlots}. Produk yang dipromosikan tampil di banner utama selama paket aktif.`
            : "Paket Reguler belum memiliki slot promosi. Upgrade ke TerasPlus/TerasGo untuk mempromosikan produk di banner utama."}
        </p>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={products.length === 0 ? "Belum ada produk" : "Produk tidak ditemukan"}
          description={
            products.length === 0
              ? "Mulai dengan menambahkan produk pertama Anda: foto menarik, harga, dan stok yang cukup."
              : "Coba kata kunci lain atau tambahkan produk baru."
          }
          action={
            products.length === 0 ? (
              <Button onClick={openAdd}>
                <Plus className="size-4" /> Tambah Produk Pertama
              </Button>
            ) : undefined
          }
        />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((p) => {
            const slotFull = !p.isHighlighted && highlightedCount >= bannerSlots;
            const highlightDisabled = togglingId === p.id || (!p.isHighlighted && (!canHighlight || slotFull || p.status === "Nonaktif"));
            return (
              <li key={p.id} className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-soft)]">
                <div className="relative h-40 w-full bg-background">
                  <img src={p.imageUrl || "/images/placeholder-food.svg"} alt={p.name} className="size-full object-cover" />
                  <div className="absolute left-2.5 top-2.5 flex flex-wrap gap-1.5">
                    <span className={cn("rounded-full border px-2 py-0.5 text-[11px] font-semibold", STATUS_STYLE[p.status] ?? STATUS_STYLE.Nonaktif)}>
                      {p.status}
                    </span>
                    {p.isHighlighted ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                        <Megaphone className="size-3" /> Dipromosikan
                      </span>
                    ) : null}
                  </div>
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-muted">{p.categoryName}</p>
                  <h3 className="mt-0.5 line-clamp-2 font-display font-bold leading-snug text-ink">{p.name}</h3>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="font-display text-lg font-extrabold text-primary">{formatRupiah(p.price)}</span>
                    <span className={cn("text-xs font-semibold", p.stock === 0 ? "text-red-600" : p.stock <= 5 ? "text-amber-700" : "text-muted")}>
                      Stok {p.stock} · {p.soldCount} terjual
                    </span>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
                    <Button size="sm" variant="outline" className="min-w-0" onClick={() => openEdit(p)}>
                      <Pencil className="size-3.5" /> Edit
                    </Button>
                    <Button
                      size="sm"
                      variant={p.isHighlighted ? "accent" : "outline"}
                      className="min-w-0"
                      onClick={() => void toggleHighlight(p)}
                      disabled={highlightDisabled}
                      title={
                        !canHighlight
                          ? "Hanya untuk mitra TerasPlus/TerasGo aktif"
                          : slotFull
                            ? "Semua slot promosi terpakai"
                            : p.status === "Nonaktif"
                              ? "Produk nonaktif tidak dapat dipromosikan"
                              : undefined
                      }
                    >
                      {togglingId === p.id ? <Loader2 className="size-3.5 animate-spin" /> : <Megaphone className="size-3.5" />}
                      {p.isHighlighted ? "Hentikan" : "Promosikan"}
                    </Button>
                    <Button
                      size="icon-sm"
                      variant="danger-outline"
                      className="ml-auto shrink-0"
                      aria-label={`Hapus ${p.name}`}
                      onClick={() => setDeleteTarget(p)}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Dialog tambah/edit */}
      <Dialog open={formOpen} onOpenChange={(open) => { if (!saving) setFormOpen(open); }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Produk" : "Tambah Produk Baru"}</DialogTitle>
            <DialogDescription>Lengkapi informasi produk. Foto persegi/landscape 4:3 memberi tampilan terbaik di katalog.</DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void submitForm(e)}>
            <DialogBody className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-[200px_1fr]">
                <div>
                  <p className="mb-1.5 text-sm font-medium text-ink">Foto Produk</p>
                  <ImageUpload
                    value={imageUrl}
                    onChange={setImageUrl}
                    folder="products"
                    aspect="aspect-square"
                    label="Unggah foto produk"
                    hint="JPG/PNG/WebP. Dikompresi otomatis."
                  />
                </div>
                <div className="space-y-4">
                  <Field label="Nama Produk" htmlFor="product-name">
                    <Input id="product-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} required placeholder="Contoh: Nasi Goreng Spesial" />
                  </Field>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Kategori" htmlFor="product-category">
                      <Select id="product-category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} required>
                        {categories.length === 0 ? <option value="">Belum ada kategori aktif</option> : null}
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="Status" htmlFor="product-status" hint={editing ? "Nonaktif = sembunyikan dari katalog." : "Status mengikuti stok."}>
                      <Select id="product-status" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
                        <option value="">Otomatis (sesuai stok)</option>
                        <option value="Nonaktif">Nonaktif</option>
                      </Select>
                    </Field>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Harga (Rp)" htmlFor="product-price">
                      <RupiahInput id="product-price" value={price} onValueChange={setPrice} maxDigits={11} required placeholder="15.000" />
                    </Field>
                    <Field label="Stok (porsi)" htmlFor="product-stock">
                      <Input id="product-stock" type="number" inputMode="numeric" min={0} step={1} value={stock} onChange={(e) => setStock(e.target.value)} required placeholder="20" />
                    </Field>
                  </div>
                </div>
              </div>
              <Field label="Deskripsi Produk" htmlFor="product-desc" hint="Ceritakan rasa, porsi, isi, atau keunggulan produk Anda (opsional).">
                <Textarea id="product-desc" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={1000} rows={3} placeholder="Contoh: Nasi goreng kampung dengan telur mata sapi, acar, dan kerupuk." />
              </Field>
              <Field label="Kata kunci pencarian" htmlFor="product-keywords" hint="Pisahkan dengan koma. Contoh: nasgor, nasi goreng kampung, sarapan.">
                <Input id="product-keywords" value={keywords} onChange={(e) => setKeywords(e.target.value)} maxLength={300} placeholder="Contoh: nasgor, nasi goreng kampung" />
              </Field>
              {formError ? (
                <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs leading-relaxed text-red-700">
                  {formError}
                </p>
              ) : null}
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setFormOpen(false)} disabled={saving}>
                Batal
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? <Loader2 className="size-4 animate-spin" /> : <Package className="size-4" />}
                {saving ? "Menyimpan…" : editing ? "Simpan Perubahan" : "Tambah Produk"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog hapus */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => { if (!open && !deleting) setDeleteTarget(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Hapus produk ini?</DialogTitle>
            <DialogDescription>
              Produk <strong>{deleteTarget?.name}</strong> akan dihapus dari katalog dan keranjang pelanggan. Riwayat pesanan lama tetap tersimpan.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)} disabled={deleting}>
              Batal
            </Button>
            <Button variant="danger" onClick={() => void confirmDelete()} disabled={deleting}>
              {deleting ? <Loader2 className="size-4 animate-spin" /> : <AlertTriangle className="size-4" />}
              {deleting ? "Menghapus…" : "Ya, hapus produk"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
