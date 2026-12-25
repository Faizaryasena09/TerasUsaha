"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, CheckCircle2, Loader2, Store } from "lucide-react";
import { toast } from "sonner";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { MapPicker } from "@/components/maps/map-picker";
import { onboardingAction } from "@/actions/auth.actions";
import type { SafeUser } from "@/types/models";

export function OnboardingForm({ user }: { user: SafeUser }) {
  const router = useRouter();
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone);
  const [address, setAddress] = useState(user.address);
  const [becomeMitra, setBecomeMitra] = useState(false);
  const [storeName, setStoreName] = useState("");
  const [storeDesc, setStoreDesc] = useState("");
  const [locationText, setLocationText] = useState("");
  const [coords, setCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const canBecomeMitra = user.role === "customer";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await onboardingAction({
        name,
        phone,
        address,
        becomeMitra: canBecomeMitra && becomeMitra,
        storeName: becomeMitra ? storeName : undefined,
        storeDesc: becomeMitra ? storeDesc : undefined,
        locationText: becomeMitra ? locationText || address : undefined,
        lat: becomeMitra ? coords?.lat ?? null : null,
        lon: becomeMitra ? coords?.lon ?? null : null,
      });
      if (!res.ok) {
        setError(res.error ?? "Gagal menyimpan profil.");
        return;
      }
      toast.success(res.message ?? "Profil lengkap.");
      router.push(res.data?.redirectTo ?? "/");
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      {error ? <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div> : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nama lengkap" htmlFor="ob-name">
          <Input id="ob-name" value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" />
        </Field>
        <Field label="Nomor WhatsApp" htmlFor="ob-phone">
          <Input id="ob-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="08xxxxxxxxxx" required inputMode="tel" autoComplete="tel" />
        </Field>
      </div>
      <Field label="Alamat lengkap" htmlFor="ob-address" hint="Dipakai sebagai alamat pengiriman default pesanan Anda.">
        <Textarea id="ob-address" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Jalan, nomor rumah, kelurahan, kota" required rows={2} autoComplete="street-address" />
      </Field>

      {canBecomeMitra ? (
        <div className="rounded-2xl border border-line bg-background p-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="flex items-center gap-2 font-display font-bold text-ink"><Store className="size-4 text-primary" /> Sekalian buka usaha sebagai mitra?</p>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Opsional. Akun Anda akan berubah menjadi mitra dan mendapat bonus 80 poin pendaftaran. Anda dapat mulai berjualan tanpa biaya langganan (paket Reguler).
              </p>
            </div>
            <Switch checked={becomeMitra} onCheckedChange={setBecomeMitra} aria-label="Daftar sekaligus sebagai mitra" />
          </div>

          {becomeMitra ? (
            <div className="mt-4 space-y-4 border-t border-line pt-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Nama usaha" htmlFor="ob-store">
                  <Input id="ob-store" value={storeName} onChange={(e) => setStoreName(e.target.value)} placeholder="Contoh: Dapur Mbak Rina" required={becomeMitra} />
                </Field>
                <Field label="Alamat usaha" htmlFor="ob-loc">
                  <Input id="ob-loc" value={locationText} onChange={(e) => setLocationText(e.target.value)} placeholder="Kosongkan untuk memakai alamat di atas" />
                </Field>
              </div>
              <Field label="Deskripsi singkat usaha" htmlFor="ob-desc">
                <Textarea id="ob-desc" value={storeDesc} onChange={(e) => setStoreDesc(e.target.value)} placeholder="Apa yang Anda jual dan apa keistimewaannya?" rows={2} />
              </Field>
              <div>
                <p className="mb-2 text-sm font-medium text-ink">Titik lokasi usaha (opsional)</p>
                <MapPicker value={coords} onChange={setCoords} height={220} />
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="flex items-start gap-2 rounded-xl bg-primary-soft px-3.5 py-3 text-xs text-primary-dark">
        <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
        <span>Data Anda hanya digunakan untuk memproses pesanan, saldo, poin, dan layanan terkait akun TerasUsaha.</span>
      </div>

      <button type="submit" disabled={loading} className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-primary px-6 text-base font-semibold text-white shadow-sm transition hover:bg-primary-dark disabled:opacity-60">
        {loading ? <Loader2 className="size-4 animate-spin" /> : null}
        {loading ? "Menyimpan…" : becomeMitra ? "Simpan & Buka Usaha" : "Simpan & Mulai Belanja"} <ArrowRight className="size-4" />
      </button>
    </form>
  );
}
