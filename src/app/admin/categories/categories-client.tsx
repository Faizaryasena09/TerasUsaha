"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertTriangle, FolderTree, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CategoryIcon } from "@/components/shared/category-icon";
import { EmptyState } from "@/components/shared/charts";
import { PageHeading } from "@/components/dashboard/dashboard-shell";
import { deleteCategoryAction, saveCategoryAction } from "@/actions/admin.actions";
import { DEFAULT_CATEGORIES } from "@/constants/status";
import { cn } from "@/lib/utils";

type CategoryRow = {
  id: string;
  name: string;
  slug: string;
  description: string;
  icon: string;
  sortOrder: number;
  isActive: number;
  productCount: number;
};

const ICON_OPTIONS = Array.from(new Set(DEFAULT_CATEGORIES.map((c) => c.icon)));

export function CategoriesAdminClient({ categories }: { categories: CategoryRow[] }) {
  const router = useRouter();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryRow | null>(null);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [icon, setIcon] = useState<string>(ICON_OPTIONS[0] ?? "UtensilsCrossed");
  const [sortOrder, setSortOrder] = useState("0");
  const [isActive, setIsActive] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<CategoryRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const activeCount = categories.filter((c) => c.isActive === 1).length;

  function openAdd() {
    setEditing(null);
    setName("");
    setSlug("");
    setDescription("");
    setIcon(ICON_OPTIONS[0] ?? "UtensilsCrossed");
    setSortOrder(String(categories.length));
    setIsActive(true);
    setError("");
    setFormOpen(true);
  }

  function openEdit(c: CategoryRow) {
    setEditing(c);
    setName(c.name);
    setSlug(c.slug);
    setDescription(c.description);
    setIcon(c.icon);
    setSortOrder(String(c.sortOrder));
    setIsActive(c.isActive === 1);
    setError("");
    setFormOpen(true);
  }

  async function submitForm(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (name.trim().length < 2) {
      setError("Nama kategori minimal 2 karakter.");
      return;
    }
    const order = Number(sortOrder);
    if (!Number.isInteger(order) || order < 0 || order > 999) {
      setError("Urutan harus angka bulat 0 sampai 999.");
      return;
    }
    setSaving(true);
    try {
      const res = await saveCategoryAction({
        id: editing?.id ?? null,
        name: name.trim(),
        slug: slug.trim(),
        description: description.trim(),
        icon: icon.trim() || "UtensilsCrossed",
        sortOrder: order,
        isActive,
      });
      if (!res.ok) {
        setError(res.error ?? "Gagal menyimpan kategori.");
        return;
      }
      toast.success(res.message ?? "Kategori berhasil disimpan.");
      setFormOpen(false);
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(c: CategoryRow, next: boolean) {
    setBusyId(c.id);
    try {
      const res = await saveCategoryAction({
        id: c.id,
        name: c.name,
        slug: c.slug,
        description: c.description,
        icon: c.icon,
        sortOrder: c.sortOrder,
        isActive: next,
      });
      if (!res.ok) {
        toast.error(res.error ?? "Gagal mengubah status kategori.");
        return;
      }
      toast.success(next ? "Kategori diaktifkan." : "Kategori dinonaktifkan.");
      router.refresh();
    } catch {
      toast.error("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setBusyId(null);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await deleteCategoryAction({ categoryId: deleteTarget.id });
      if (!res.ok) {
        toast.error(res.error ?? "Gagal menghapus kategori.");
        return;
      }
      toast.success(res.message ?? "Kategori dihapus.");
      setDeleteTarget(null);
      router.refresh();
    } catch {
      toast.error("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div>
      <PageHeading
        title="Kelola Kategori"
        description="Atur kategori katalog yang dipakai mitra saat menambah produk dan pembeli saat menjelajahi. Kategori nonaktif tidak tampil di filter publik."
        actions={
          <>
            <Badge variant="outline">{activeCount} aktif dari {categories.length}</Badge>
            <Button onClick={openAdd}>
              <Plus className="size-4" /> Tambah Kategori
            </Button>
          </>
        }
      />

      {categories.length === 0 ? (
        <EmptyState
          title="Belum ada kategori"
          description="Tambahkan kategori pertama agar mitra dapat mengelompokkan produknya."
          action={
            <Button onClick={openAdd}>
              <Plus className="size-4" /> Tambah Kategori
            </Button>
          }
        />
      ) : (
        <section className="overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-soft)]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-background/60 text-xs uppercase tracking-wide text-muted">
                  <th className="px-5 py-3 font-semibold">Urutan</th>
                  <th className="px-5 py-3 font-semibold">Kategori</th>
                  <th className="px-5 py-3 font-semibold">Slug</th>
                  <th className="px-5 py-3 font-semibold">Produk</th>
                  <th className="px-5 py-3 font-semibold">Aktif</th>
                  <th className="px-5 py-3 text-right font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {categories.map((c) => {
                  const busy = busyId === c.id;
                  return (
                    <tr key={c.id} className={cn(c.isActive !== 1 && "bg-background/40")}>
                      <td className="px-5 py-3.5 font-display font-bold text-muted">{c.sortOrder}</td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-start gap-3">
                          <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", c.isActive === 1 ? "bg-primary-light text-primary-dark" : "bg-slate-100 text-slate-500")}>
                            <CategoryIcon name={c.icon} className="size-5" />
                          </span>
                          <div className="min-w-0">
                            <p className="font-semibold text-ink">{c.name}</p>
                            <p className="mt-0.5 line-clamp-2 max-w-xs text-xs leading-relaxed text-muted">{c.description || "Tanpa deskripsi."}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <code className="rounded-md bg-background px-1.5 py-0.5 text-xs text-muted">{c.slug}</code>
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge variant={c.productCount > 0 ? "outline" : "muted"}>{c.productCount} produk</Badge>
                      </td>
                      <td className="px-5 py-3.5">
                        <Switch checked={c.isActive === 1} onCheckedChange={(checked) => void toggleActive(c, checked)} disabled={busy} aria-label={`Aktifkan kategori ${c.name}`} />
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex justify-end gap-2">
                          <Button size="sm" variant="outline" onClick={() => openEdit(c)}>
                            <Pencil className="size-3.5" /> Edit
                          </Button>
                          <Button size="icon-sm" variant="danger-outline" aria-label={`Hapus ${c.name}`} onClick={() => setDeleteTarget(c)}>
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <p className="mt-4 flex items-start gap-2 rounded-2xl border border-line bg-primary-soft px-4 py-3 text-xs leading-relaxed text-primary-dark">
        <FolderTree className="mt-0.5 size-4 shrink-0" />
        <span>
          Kategori dengan produk tidak dapat dihapus — nonaktifkan saja agar produk lama tetap memiliki kategori. Kategori &ldquo;Sayur &amp; Bahan Segar&rdquo; dipakai fitur ide resep AI Koki.
        </span>
      </p>

      {/* Dialog tambah/edit */}
      <Dialog open={formOpen} onOpenChange={(open) => { if (!saving) setFormOpen(open); }}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Kategori" : "Tambah Kategori Baru"}</DialogTitle>
            <DialogDescription>Nama dan ikon akan tampil di beranda, filter Jelajahi, dan form produk mitra.</DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void submitForm(e)}>
            <DialogBody>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Nama Kategori" htmlFor="cat-name">
                  <Input id="cat-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required placeholder="Contoh: Makanan Berat" />
                </Field>
                <Field label="Slug" htmlFor="cat-slug" hint="Kosongkan untuk dibuat otomatis dari nama.">
                  <Input id="cat-slug" value={slug} onChange={(e) => setSlug(e.target.value)} maxLength={60} placeholder="makanan-berat" />
                </Field>
                <Field label="Deskripsi" htmlFor="cat-desc" className="sm:col-span-2">
                  <Textarea id="cat-desc" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={300} rows={2} placeholder="Penjelasan singkat isi kategori." />
                </Field>
                <Field label="Urutan Tampil" htmlFor="cat-order" hint="Angka kecil tampil lebih dulu (0–999).">
                  <Input id="cat-order" type="number" min={0} max={999} step={1} value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} required />
                </Field>
                <Field label="Nama Ikon" htmlFor="cat-icon" hint="Pilih salah satu ikon yang tersedia.">
                  <Input id="cat-icon" value={icon} onChange={(e) => setIcon(e.target.value)} maxLength={40} list="category-icon-options" required />
                  <datalist id="category-icon-options">
                    {ICON_OPTIONS.map((opt) => (
                      <option key={opt} value={opt} />
                    ))}
                  </datalist>
                </Field>
              </div>

              <div>
                <p className="mb-2 text-xs font-medium text-muted">Pratinjau ikon</p>
                <div className="flex flex-wrap gap-2">
                  {ICON_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setIcon(opt)}
                      className={cn(
                        "inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition",
                        icon === opt ? "border-primary bg-primary-soft text-primary-dark" : "border-line bg-surface text-muted hover:border-primary/30",
                      )}
                    >
                      <CategoryIcon name={opt} className="size-4" /> {opt}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center justify-between gap-3 rounded-xl border border-line bg-background px-3.5 py-3">
                <span>
                  <span className="block text-sm font-semibold text-ink">Kategori aktif</span>
                  <span className="block text-xs text-muted">Kategori nonaktif tidak tampil di filter katalog publik.</span>
                </span>
                <Switch checked={isActive} onCheckedChange={setIsActive} aria-label="Aktifkan kategori" />
              </label>

              {error ? (
                <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs leading-relaxed text-red-700">
                  {error}
                </p>
              ) : null}
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setFormOpen(false)} disabled={saving}>
                Batal
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? <Loader2 className="size-4 animate-spin" /> : <FolderTree className="size-4" />}
                {saving ? "Menyimpan…" : editing ? "Simpan Perubahan" : "Tambah Kategori"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog hapus */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => { if (!open && !deleting) setDeleteTarget(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Hapus kategori {deleteTarget?.name}?</DialogTitle>
            <DialogDescription>
              {deleteTarget && deleteTarget.productCount > 0
                ? `Kategori ini masih dipakai oleh ${deleteTarget.productCount} produk sehingga kemungkinan besar tidak dapat dihapus. Nonaktifkan saja kategori ini.`
                : "Kategori akan dihapus permanen. Tindakan ini tercatat di audit log."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)} disabled={deleting}>
              Batal
            </Button>
            <Button variant="danger" onClick={() => void confirmDelete()} disabled={deleting}>
              {deleting ? <Loader2 className="size-4 animate-spin" /> : <AlertTriangle className="size-4" />}
              {deleting ? "Menghapus…" : "Ya, hapus kategori"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
