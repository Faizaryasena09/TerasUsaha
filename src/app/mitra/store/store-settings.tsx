"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  AlertTriangle,
  Banknote,
  Clock,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  MapPin,
  QrCode,
  Save,
  Store,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ImageUpload } from "@/components/shared/image-upload";
import { MapPicker } from "@/components/maps";
import { PageHeading } from "@/components/dashboard/dashboard-shell";
import { toggleStoreClosedAction, updateStoreAction } from "@/actions/mitra.actions";
import type { LatLon } from "@/lib/maps";

export interface StoreFormValues {
  storeName: string;
  storeSlug: string;
  storeDesc: string;
  storePhoto: string;
  storeCover: string;
  locationText: string;
  lat: number | null;
  lon: number | null;
  openTime: string;
  closeTime: string;
  phone: string;
  danaNumber: string;
  gopayNumber: string;
  bankAccount: string;
  qrisUrl: string;
}

export function StoreSettings({
  storeId,
  plan,
  canCustomSlug,
  isClosed,
  slugUpdatedAt: _slugUpdatedAt,
  nextSlugChangeAt,
  initial,
}: {
  storeId: string;
  plan: string;
  canCustomSlug: boolean;
  isClosed: boolean;
  slugUpdatedAt: string | null;
  nextSlugChangeAt: string | null;
  initial: StoreFormValues;
}) {
  const router = useRouter();
  const [form, setForm] = useState<StoreFormValues>(initial);
  const [now] = useState(() => Date.now());
  const [coords, setCoords] = useState<LatLon | null>(
    initial.lat != null && initial.lon != null ? { lat: initial.lat, lon: initial.lon } : null,
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const open = !isClosed;
  const [toggling, setToggling] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);

  function update<K extends keyof StoreFormValues>(key: K, value: StoreFormValues[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (form.storeName.trim().length < 2) {
      setError("Nama usaha minimal 2 karakter.");
      return;
    }
    if (form.locationText.trim().length < 5) {
      setError("Alamat usaha minimal 5 karakter.");
      return;
    }
    if (form.phone.trim().length < 8) {
      setError("Nomor WhatsApp tidak valid (minimal 8 digit).");
      return;
    }
    setSaving(true);
    try {
      const res = await updateStoreAction({
        ...form,
        storeName: form.storeName.trim(),
        storeDesc: form.storeDesc.trim(),
        locationText: form.locationText.trim(),
        phone: form.phone.trim(),
        lat: coords?.lat ?? null,
        lon: coords?.lon ?? null,
      });
      if (!res.ok) {
        setError(res.error ?? "Gagal menyimpan pengaturan toko.");
        toast.error(res.error ?? "Gagal menyimpan pengaturan toko.");
        return;
      }
      toast.success(res.message ?? "Pengaturan toko berhasil disimpan.");
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setSaving(false);
    }
  }

  async function applyClosed(closed: boolean) {
    setToggling(true);
    try {
      const res = await toggleStoreClosedAction({ closed });
      if (!res.ok) {
        toast.error(res.error ?? "Gagal mengubah status toko.");
        return;
      }
      toast.success(res.message ?? "Status toko diperbarui.");
      setConfirmClose(false);
      router.refresh();
    } catch {
      toast.error("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setToggling(false);
    }
  }

  function onOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      if (!open) void applyClosed(false);
    } else if (open) {
      setConfirmClose(true);
    }
  }

  return (
    <div>
      <PageHeading
        title="Pengaturan Toko"
        description="Lengkapi identitas toko, lokasi, jam operasional, dan tujuan pembayaran transfer untuk pembeli."
        actions={
          plan !== "reguler" ? (
            <Button asChild variant="outline" size="sm">
              <Link href={`/stores/${storeId}`} target="_blank">
                <ExternalLink className="size-3.5" /> Lihat Halaman Toko
              </Link>
            </Button>
          ) : null
        }
      />

      {/* Status buka/tutup */}
      <section className="mb-5 rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className={`grid size-11 shrink-0 place-items-center rounded-2xl ${open ? "bg-primary-light text-primary-dark" : "bg-red-50 text-red-600"}`}>
              <Store className="size-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-lg font-bold text-ink">Status Toko</h2>
                <Badge variant={open ? "default" : "danger"}>{open ? "BUKA" : "TUTUP"}</Badge>
                <Badge variant={plan === "reguler" ? "muted" : "outline"}>Paket {plan === "go" ? "Go" : plan === "plus" ? "Plus" : "Reguler"}</Badge>
              </div>
              <p className="mt-1 max-w-xl text-sm leading-relaxed text-muted">
                {open
                  ? "Toko Anda terbuka dan dapat menerima pesanan baru. Matikan sakelar bila sedang tutup atau stok sedang kosong."
                  : "Toko Anda sedang TUTUP. Pelanggan tidak dapat membuat pesanan baru sampai Anda membukanya kembali."}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-3 sm:flex-col sm:items-end">
            <Switch checked={open} onCheckedChange={onOpenChange} disabled={toggling} aria-label="Sakelar status buka/tutup toko" />
            <span className="text-xs font-semibold text-muted">{toggling ? "Menyimpan…" : open ? "Toko Buka" : "Toko Tutup"}</span>
          </div>
        </div>
      </section>

      {plan === "reguler" ? (
        <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 size-5 shrink-0" />
            <span>Halaman toko publik di direktori hanya aktif untuk mitra berlangganan Plus atau Go. Produk Anda tetap tampil di katalog Jelajahi.</span>
          </p>
          <Button asChild size="sm" variant="accent" className="shrink-0">
            <Link href="/mitra/membership">Upgrade Paket</Link>
          </Button>
        </div>
      ) : null}

      <form onSubmit={(e) => void save(e)} className="grid gap-5 lg:grid-cols-[1fr_360px] lg:items-start">
        <div className="space-y-5">
          {/* Identitas toko */}
          <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)] sm:p-6">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
              <Store className="size-5 text-primary" /> Identitas Toko
            </h2>
            <p className="mt-1 text-sm text-muted">Tampil di katalog, halaman toko, dan saat pembeli melihat detail pesanan.</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Field label="Nama Usaha" htmlFor="store-name">
                  <Input id="store-name" value={form.storeName} onChange={(e) => update("storeName", e.target.value)} maxLength={100} required placeholder="Contoh: Warung Bu Sari" />
                </Field>
              </div>
              <div className="sm:col-span-2">
                <Field
                  label="URL Halaman Toko"
                  htmlFor="store-slug"
                  hint={canCustomSlug
                    ? "Khusus TerasPlus/TerasGo. Gunakan huruf kecil, angka, atau tanda hubung. URL hanya bisa diubah 1 kali dalam 30 hari."
                    : "URL toko khusus tersedia untuk mitra TerasPlus atau TerasGo. Saat ini URL toko memakai nama toko."}
                >
                  <div className="flex items-center rounded-xl border border-line bg-background focus-within:border-primary/40 focus-within:ring-2 focus-within:ring-primary/10">
                    <span className="shrink-0 border-r border-line px-3 py-2.5 text-sm text-muted">terasusaha.sensrvr.my.id/</span>
                    <input
                      id="store-slug"
                      value={form.storeSlug}
                      onChange={(e) => update("storeSlug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))}
                      maxLength={60}
                      disabled={!canCustomSlug}
                      placeholder="tokosaya"
                      className="min-w-0 flex-1 bg-transparent px-3 py-2.5 text-sm text-ink outline-none disabled:cursor-not-allowed disabled:opacity-60"
                    />
                  </div>
                </Field>
                <div className="mt-2 space-y-1 text-xs text-muted">
                  <p>Pratinjau: <span className="font-medium text-ink">/{(form.storeSlug || "").trim() || "nama-toko-anda"}</span></p>
                  {canCustomSlug ? (
                    nextSlugChangeAt && new Date(nextSlugChangeAt).getTime() > now ? (
                      <p>Perubahan URL berikutnya bisa dilakukan setelah {new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "long", year: "numeric", timeZone: "Asia/Jakarta" }).format(new Date(nextSlugChangeAt))}.</p>
                    ) : (
                      <p>Anda bisa mengubah URL sekarang. Setelah disimpan, URL baru bisa diubah lagi setelah 30 hari.</p>
                    )
                  ) : (
                    <p>Aktifkan TerasPlus atau TerasGo untuk memilih URL toko sendiri.</p>
                  )}
                </div>
              </div>
              <div className="sm:col-span-2">
                <Field label="Deskripsi Toko" htmlFor="store-desc" hint="Ceritakan keunikan usaha Anda: menu andalan, bahan, atau cerita di baliknya.">
                  <Textarea id="store-desc" value={form.storeDesc} onChange={(e) => update("storeDesc", e.target.value)} maxLength={1000} rows={3} placeholder="Contoh: Masakan rumahan khas Jawa dengan bahan segar setiap hari." />
                </Field>
              </div>
              <div>
                <p className="mb-1.5 text-sm font-medium text-ink">
                  <ImageIcon className="mr-1 inline size-4 text-primary" /> Foto Profil Toko
                </p>
                <ImageUpload value={form.storePhoto} onChange={(url) => update("storePhoto", url)} folder="stores" aspect="aspect-square" label="Unggah foto toko" hint="Foto tempat usaha atau produk andalan (1:1)." />
              </div>
              <div>
                <p className="mb-1.5 text-sm font-medium text-ink">
                  <ImageIcon className="mr-1 inline size-4 text-primary" /> Foto Sampul Toko
                </p>
                <ImageUpload value={form.storeCover} onChange={(url) => update("storeCover", url)} folder="stores" aspect="aspect-video" label="Unggah sampul toko" hint="Gambar lanskap untuk bagian atas halaman toko." />
              </div>
            </div>
          </section>

          {/* Lokasi & jam */}
          <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)] sm:p-6">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
              <MapPin className="size-5 text-primary" /> Lokasi &amp; Jam Operasional
            </h2>
            <p className="mt-1 text-sm text-muted">Titik peta dipakai pembeli untuk menemukan toko dan mengurutkan jarak terdekat.</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Field label="Alamat Usaha" htmlFor="store-location" hint="Tulis alamat lengkap yang mudah dikenali pembeli.">
                  <Textarea id="store-location" value={form.locationText} onChange={(e) => update("locationText", e.target.value)} maxLength={300} rows={2} required />
                </Field>
              </div>
              <Field label="Jam Buka" htmlFor="store-open">
                <Input id="store-open" type="time" value={form.openTime} onChange={(e) => update("openTime", e.target.value)} required />
              </Field>
              <Field label="Jam Tutup" htmlFor="store-close" hint="Jam bersifat informasi; status buka/tutup diatur lewat sakelar di atas.">
                <Input id="store-close" type="time" value={form.closeTime} onChange={(e) => update("closeTime", e.target.value)} required />
              </Field>
              <div className="sm:col-span-2">
                <Field label="Nomor WhatsApp Toko" htmlFor="store-phone" hint="Kontak telepon toko. Pembeli menghubungi Anda lewat fitur Chat internal di web.">
                  <Input id="store-phone" value={form.phone} onChange={(e) => update("phone", e.target.value)} maxLength={20} inputMode="tel" required placeholder="08xxxxxxxxxx" />
                </Field>
              </div>
              <div className="sm:col-span-2">
                <p className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-ink">
                  <Clock className="size-4 text-primary" /> Titik Lokasi di Peta
                </p>
                <MapPicker value={coords} onChange={setCoords} height={260} />
              </div>
            </div>
          </section>

          {/* Pembayaran */}
          <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)] sm:p-6">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
              <Wallet className="size-5 text-primary" /> Tujuan Pembayaran Transfer
            </h2>
            <p className="mt-1 text-sm text-muted">
              Ditampilkan kepada pembeli yang memilih Transfer / QRIS Manual saat checkout. Kosongkan yang tidak Anda miliki.
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label="Nomor DANA" htmlFor="store-dana">
                <Input id="store-dana" value={form.danaNumber} onChange={(e) => update("danaNumber", e.target.value)} maxLength={60} placeholder="08xxxxxxxxxx" />
              </Field>
              <Field label="Nomor GoPay" htmlFor="store-gopay">
                <Input id="store-gopay" value={form.gopayNumber} onChange={(e) => update("gopayNumber", e.target.value)} maxLength={60} placeholder="08xxxxxxxxxx" />
              </Field>
              <div className="sm:col-span-2">
                <Field label="Rekening Bank" htmlFor="store-bank" hint="Contoh: BRI 0123456789 a.n Nama Pemilik">
                  <Input id="store-bank" value={form.bankAccount} onChange={(e) => update("bankAccount", e.target.value)} maxLength={150} placeholder="BCA 1234567890 a.n Nama Pemilik" />
                </Field>
              </div>
              <div className="sm:col-span-2 max-w-xs">
                <p className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-ink">
                  <QrCode className="size-4 text-primary" /> Gambar QRIS
                </p>
                <ImageUpload value={form.qrisUrl} onChange={(url) => update("qrisUrl", url)} folder="qris" aspect="aspect-square" label="Unggah gambar QRIS" hint="Foto/scan QRIS Anda, pastikan kode terlihat jelas." />
              </div>
            </div>
          </section>
        </div>

        {/* Ringkasan & simpan */}
        <aside className="space-y-4 lg:sticky lg:top-24">
          {error ? (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs leading-relaxed text-red-700">
              {error}
            </p>
          ) : null}
          <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)]">
            <h2 className="font-display font-bold text-ink">Pratinjau Cepat</h2>
            <div className="mt-3 overflow-hidden rounded-xl border border-line">
              <div className="relative h-24 bg-primary-light">
                {form.storeCover ? <img src={form.storeCover} alt="" className="size-full object-cover" /> : null}
              </div>
              <div className="p-3.5">
                <p className="font-display font-bold text-ink">{form.storeName || "Nama Usaha Anda"}</p>
                <p className="mt-0.5 line-clamp-2 text-xs text-muted">{form.storeDesc || "Deskripsi singkat toko Anda."}</p>
                <p className="mt-2 flex items-center gap-1 text-[11px] text-muted">
                  <Clock className="size-3" /> {form.openTime || "--:--"}-{form.closeTime || "--:--"} WIB
                </p>
              </div>
            </div>
            <Button type="submit" className="mt-4 w-full" disabled={saving}>
              {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
              {saving ? "Menyimpan…" : "Simpan Pengaturan Toko"}
            </Button>
            <p className="mt-2.5 flex items-start gap-1.5 text-[11px] leading-relaxed text-muted">
              <Banknote className="mt-0.5 size-3.5 shrink-0 text-primary" />
              Data pembayaran hanya untuk memudahkan transfer manual pembeli. Verifikasi pembayaran tetap Anda lakukan sendiri di halaman Pesanan.
            </p>
          </section>
        </aside>
      </form>

      {/* Konfirmasi tutup toko */}
      <Dialog open={confirmClose} onOpenChange={(o) => { if (!o && !toggling) setConfirmClose(false); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Tutup toko sementara?</DialogTitle>
            <DialogDescription>
              Selama toko ditutup, pelanggan tidak dapat membuat pesanan baru. Pesanan yang sudah masuk tetap dapat Anda proses seperti biasa.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmClose(false)} disabled={toggling}>
              Batal
            </Button>
            <Button variant="danger" onClick={() => void applyClosed(true)} disabled={toggling}>
              {toggling ? <Loader2 className="size-4 animate-spin" /> : <Store className="size-4" />}
              {toggling ? "Menutup…" : "Ya, tutup toko"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
