"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  ExternalLink,
  ImagePlus,
  Loader2,
  Megaphone,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ImageUpload } from "@/components/shared/image-upload";
import { EmptyState } from "@/components/shared/charts";
import { PageHeading } from "@/components/dashboard/dashboard-shell";
import { deleteBannerAction, saveBannerAction } from "@/actions/admin.actions";
import { formatDateTime } from "@/lib/format";

type BannerRow = {
  id: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  linkUrl: string;
  slot: number;
  isActive: number;
  startsAt: string | null;
  endsAt: string | null;
  createdAt: string;
  updatedAt: string;
};

function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function bannerState(b: BannerRow, now: Date): { label: string; variant: "default" | "muted" | "accent" | "outline" } {
  if (b.isActive !== 1) return { label: "Nonaktif", variant: "muted" };
  if (b.startsAt && new Date(b.startsAt) > now) return { label: "Terjadwal", variant: "accent" };
  if (b.endsAt && new Date(b.endsAt) < now) return { label: "Berakhir", variant: "outline" };
  return { label: "Tayang", variant: "default" };
}

export function BannersAdminClient({ banners }: { banners: BannerRow[] }) {
  const router = useRouter();
  const now = new Date();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<BannerRow | null>(null);
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [linkUrl, setLinkUrl] = useState("/explore");
  const [slot, setSlot] = useState("1");
  const [isActive, setIsActive] = useState(true);
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BannerRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const liveCount = banners.filter((b) => bannerState(b, now).label === "Tayang").length;

  function openAdd() {
    setEditing(null);
    setTitle("");
    setSubtitle("");
    setImageUrl("");
    setLinkUrl("/explore");
    setSlot(String(banners.length + 1));
    setIsActive(true);
    setStartsAt("");
    setEndsAt("");
    setError("");
    setFormOpen(true);
  }

  function openEdit(b: BannerRow) {
    setEditing(b);
    setTitle(b.title);
    setSubtitle(b.subtitle);
    setImageUrl(b.imageUrl);
    setLinkUrl(b.linkUrl);
    setSlot(String(b.slot));
    setIsActive(b.isActive === 1);
    setStartsAt(toLocalInput(b.startsAt));
    setEndsAt(toLocalInput(b.endsAt));
    setError("");
    setFormOpen(true);
  }

  async function submitForm(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (title.trim().length < 2) {
      setError("Judul banner minimal 2 karakter.");
      return;
    }
    if (!imageUrl) {
      setError("Unggah gambar banner terlebih dahulu.");
      return;
    }
    const slotNum = Number(slot);
    if (!Number.isInteger(slotNum) || slotNum < 1 || slotNum > 20) {
      setError("Urutan slot harus angka bulat 1 sampai 20.");
      return;
    }
    const startIso = startsAt ? new Date(startsAt).toISOString() : null;
    const endIso = endsAt ? new Date(endsAt).toISOString() : null;
    if (startIso && endIso && new Date(startIso) > new Date(endIso)) {
      setError("Waktu mulai harus sebelum waktu berakhir.");
      return;
    }
    setSaving(true);
    try {
      const res = await saveBannerAction({
        id: editing?.id ?? null,
        title: title.trim(),
        subtitle: subtitle.trim(),
        imageUrl,
        linkUrl: linkUrl.trim() || "/explore",
        slot: slotNum,
        isActive,
        startsAt: startIso,
        endsAt: endIso,
      });
      if (!res.ok) {
        setError(res.error ?? "Gagal menyimpan banner.");
        return;
      }
      toast.success(res.message ?? "Banner berhasil disimpan.");
      setFormOpen(false);
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(b: BannerRow, next: boolean) {
    setBusyId(b.id);
    try {
      const res = await saveBannerAction({
        id: b.id,
        title: b.title,
        subtitle: b.subtitle,
        imageUrl: b.imageUrl,
        linkUrl: b.linkUrl,
        slot: b.slot,
        isActive: next,
        startsAt: b.startsAt,
        endsAt: b.endsAt,
      });
      if (!res.ok) {
        toast.error(res.error ?? "Gagal mengubah status banner.");
        return;
      }
      toast.success(next ? "Banner diaktifkan." : "Banner dinonaktifkan.");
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
      const res = await deleteBannerAction({ bannerId: deleteTarget.id });
      if (!res.ok) {
        toast.error(res.error ?? "Gagal menghapus banner.");
        return;
      }
      toast.success(res.message ?? "Banner dihapus.");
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
        title="Banner Promosi"
        description="Kelola banner kampanye yang tampil di beranda (carousel) dan banner produk unggulan mitra. Banner dengan urutan slot kecil tampil lebih dulu."
        actions={
          <Button onClick={openAdd}>
            <Plus className="size-4" /> Tambah Banner
          </Button>
        }
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-line bg-surface p-4 shadow-[var(--shadow-soft)] sm:p-5">
          <p className="flex items-center gap-2 text-xs font-medium text-muted">
            <Megaphone className="size-3.5 text-primary" /> Total Banner
          </p>
          <p className="mt-1.5 font-display text-2xl font-extrabold text-ink">{banners.length}</p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-4 shadow-[var(--shadow-soft)] sm:p-5">
          <p className="flex items-center gap-2 text-xs font-medium text-muted">
            <ImagePlus className="size-3.5 text-primary" /> Sedang Tayang
          </p>
          <p className="mt-1.5 font-display text-2xl font-extrabold text-primary">{liveCount}</p>
          <p className="mt-1 text-[11px] text-muted">Aktif dan berada dalam periode tayang</p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-4 shadow-[var(--shadow-soft)] sm:p-5">
          <p className="flex items-center gap-2 text-xs font-medium text-muted">
            <CalendarClock className="size-3.5 text-amber-500" /> Terjadwal / Berakhir
          </p>
          <p className="mt-1.5 font-display text-2xl font-extrabold text-ink">
            {banners.filter((b) => ["Terjadwal", "Berakhir"].includes(bannerState(b, now).label)).length}
          </p>
        </div>
      </div>

      {banners.length === 0 ? (
        <EmptyState
          title="Belum ada banner"
          description="Tambahkan banner kampanye pertama Anda untuk ditampilkan di beranda TerasUsaha."
          action={
            <Button onClick={openAdd}>
              <Plus className="size-4" /> Tambah Banner
            </Button>
          }
        />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {banners.map((b) => {
            const st = bannerState(b, now);
            const busy = busyId === b.id;
            return (
              <li key={b.id} className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-soft)]">
                <div className="relative h-40 w-full bg-background">
                  <img src={b.imageUrl} alt={b.title} className="size-full object-cover" />
                  <div className="absolute left-2.5 top-2.5 flex gap-1.5">
                    <Badge variant={st.variant}>{st.label}</Badge>
                    <Badge variant="dark">Slot {b.slot}</Badge>
                  </div>
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <h2 className="font-display font-bold leading-snug text-ink">{b.title}</h2>
                  <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted">{b.subtitle || "Tanpa subjudul."}</p>
                  <p className="mt-2 flex items-center gap-1.5 truncate text-xs text-muted">
                    <ExternalLink className="size-3.5 shrink-0 text-primary" /> {b.linkUrl}
                  </p>
                  <div className="mt-2.5 space-y-0.5 text-[11px] text-muted">
                    {b.startsAt ? <p>Mulai: {formatDateTime(b.startsAt)}</p> : <p>Mulai: segera setelah diaktifkan</p>}
                    {b.endsAt ? <p>Berakhir: {formatDateTime(b.endsAt)}</p> : <p>Berakhir: tanpa batas waktu</p>}
                  </div>
                  <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-line pt-3.5">
                    <label className="flex items-center gap-2 text-xs font-semibold text-ink">
                      <Switch checked={b.isActive === 1} onCheckedChange={(checked) => void toggleActive(b, checked)} disabled={busy} aria-label={`Aktifkan ${b.title}`} />
                      {b.isActive === 1 ? "Aktif" : "Nonaktif"}
                    </label>
                    <span className="ml-auto flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => openEdit(b)}>
                        <Pencil className="size-3.5" /> Edit
                      </Button>
                      <Button size="icon-sm" variant="danger-outline" aria-label={`Hapus ${b.title}`} onClick={() => setDeleteTarget(b)}>
                        <Trash2 className="size-3.5" />
                      </Button>
                    </span>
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
            <DialogTitle>{editing ? "Edit Banner" : "Tambah Banner Baru"}</DialogTitle>
            <DialogDescription>Gambar lanskap (16:9 atau 4:3) memberi tampilan terbaik di carousel beranda.</DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void submitForm(e)}>
            <DialogBody>
              <ImageUpload
                value={imageUrl}
                onChange={setImageUrl}
                folder="banners"
                aspect="aspect-video"
                label="Unggah gambar banner"
                hint="JPG/PNG/WebP, disarankan minimal 1200×600 px. Dikompresi otomatis."
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Judul Banner" htmlFor="banner-title" className="sm:col-span-2">
                  <Input id="banner-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} required placeholder="Contoh: Promo Akhir Pekan Kuliner Lokal" />
                </Field>
                <Field label="Subjudul" htmlFor="banner-subtitle" className="sm:col-span-2">
                  <Textarea id="banner-subtitle" value={subtitle} onChange={(e) => setSubtitle(e.target.value)} maxLength={200} rows={2} placeholder="Tulisan pendukung singkat (opsional)." />
                </Field>
                <Field label="Tautan Tujuan" htmlFor="banner-link" hint="Path internal (mis. /explore atau /stores/usr_xxx) atau URL https.">
                  <Input id="banner-link" value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} maxLength={500} placeholder="/explore" />
                </Field>
                <Field label="Urutan Slot" htmlFor="banner-slot" hint="1–20. Slot kecil tampil lebih dulu.">
                  <Input id="banner-slot" type="number" min={1} max={20} step={1} value={slot} onChange={(e) => setSlot(e.target.value)} required />
                </Field>
                <Field label="Mulai Tayang" htmlFor="banner-start" hint="Kosongkan untuk langsung tayang saat aktif.">
                  <Input id="banner-start" type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
                </Field>
                <Field label="Berakhir" htmlFor="banner-end" hint="Kosongkan untuk tayang tanpa batas waktu.">
                  <Input id="banner-end" type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
                </Field>
              </div>
              <label className="flex items-center justify-between gap-3 rounded-xl border border-line bg-background px-3.5 py-3">
                <span>
                  <span className="block text-sm font-semibold text-ink">Aktifkan banner</span>
                  <span className="block text-xs text-muted">Banner hanya tampil di beranda bila aktif dan dalam periode tayang.</span>
                </span>
                <Switch checked={isActive} onCheckedChange={setIsActive} aria-label="Aktifkan banner" />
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
                {saving ? <Loader2 className="size-4 animate-spin" /> : <Megaphone className="size-4" />}
                {saving ? "Menyimpan…" : editing ? "Simpan Perubahan" : "Tambah Banner"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog hapus */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => { if (!open && !deleting) setDeleteTarget(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Hapus banner ini?</DialogTitle>
            <DialogDescription>
              Banner <strong>{deleteTarget?.title}</strong> akan dihapus permanen dari beranda. Tindakan tercatat di audit log.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)} disabled={deleting}>
              Batal
            </Button>
            <Button variant="danger" onClick={() => void confirmDelete()} disabled={deleting}>
              {deleting ? <Loader2 className="size-4 animate-spin" /> : <AlertTriangle className="size-4" />}
              {deleting ? "Menghapus…" : "Ya, hapus banner"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
