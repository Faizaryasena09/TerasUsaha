"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Eye, EyeOff, Loader2, Store, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { MapPicker } from "@/components/maps/map-picker";
import { registerCustomerAction, registerMitraAction } from "@/actions/auth.actions";
import { cn } from "@/lib/utils";

export function RegisterForms({ initialRole, next, inviteCode }: { initialRole: "customer" | "mitra"; next: string; inviteCode: string }) {
  const router = useRouter();
  const [role, setRole] = useState<"customer" | "mitra">(initialRole);
  const [showPassword, setShowPassword] = useState(false);
  const [agree, setAgree] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Pelanggan
  const [cName, setCName] = useState("");
  const [cEmail, setCEmail] = useState("");
  const [cPassword, setCPassword] = useState("");
  const [cPhone, setCPhone] = useState("");
  const [cAddress, setCAddress] = useState("");

  // Mitra
  const [mName, setMName] = useState("");
  const [mStore, setMStore] = useState("");
  const [mEmail, setMEmail] = useState("");
  const [mPassword, setMPassword] = useState("");
  const [mPhone, setMPhone] = useState("");
  const [mLocation, setMLocation] = useState("");
  const [mCoords, setMCoords] = useState<{ lat: number; lon: number } | null>(null);

  function switchRole(value: string) {
    const nextRole = value === "mitra" ? "mitra" : "customer";
    setRole(nextRole);
    setError("");
    const params = new URLSearchParams();
    if (nextRole === "mitra") params.set("role", "mitra");
    if (next) params.set("next", next);
    if (inviteCode) params.set("ref", inviteCode);
    const qs = params.toString();
    router.replace(qs ? `/register?${qs}` : "/register", { scroll: false });
  }

  async function submitCustomer(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!agree) {
      setError("Centang persetujuan syarat & kebijakan privasi terlebih dahulu.");
      return;
    }
    setLoading(true);
    try {
      const res = await registerCustomerAction({ name: cName, email: cEmail, password: cPassword, phone: cPhone, address: cAddress, next: next || null });
      if (!res.ok) {
        setError(res.error ?? "Pendaftaran gagal.");
        return;
      }
      toast.success(res.message ?? "Akun berhasil dibuat.");
      router.push(res.data?.redirectTo ?? (next || "/"));
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  async function submitMitra(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!agree) {
      setError("Centang persetujuan syarat & kebijakan privasi terlebih dahulu.");
      return;
    }
    setLoading(true);
    try {
      const res = await registerMitraAction({
        name: mName,
        storeName: mStore,
        email: mEmail,
        password: mPassword,
        phone: mPhone,
        locationText: mLocation,
        lat: mCoords?.lat ?? null,
        lon: mCoords?.lon ?? null,
        next: next || null,
      });
      if (!res.ok) {
        setError(res.error ?? "Pendaftaran gagal.");
        return;
      }
      toast.success(res.message ?? "Akun mitra berhasil dibuat.");
      router.push(res.data?.redirectTo ?? (next || "/mitra/store"));
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-widest text-primary">Bergabung dengan TerasUsaha</p>
      <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-ink">Buat akun baru</h1>
      <p className="mt-2 text-sm text-muted">Daftar gratis. Pelanggan mendapat 50 poin, mitra baru mendapat 80 poin.</p>

      {error ? <div role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div> : null}

      <Tabs value={role} onValueChange={switchRole} className="mt-5">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="customer"><Users className="size-4" /> Pelanggan</TabsTrigger>
          <TabsTrigger value="mitra"><Store className="size-4" /> Mitra / Pemilik Usaha</TabsTrigger>
        </TabsList>

        <TabsContent value="customer">
          <form onSubmit={submitCustomer} className="space-y-3.5" noValidate>
            <Field label="Nama lengkap" htmlFor="c-name">
              <Input id="c-name" value={cName} onChange={(e) => setCName(e.target.value)} placeholder="Contoh: Budi Santoso" autoComplete="name" required />
            </Field>
            <Field label="Email" htmlFor="c-email">
              <Input id="c-email" type="email" value={cEmail} onChange={(e) => setCEmail(e.target.value)} placeholder="nama@email.com" autoComplete="email" required />
            </Field>
            <div className="grid gap-3.5 sm:grid-cols-2">
              <Field label="Nomor WhatsApp" htmlFor="c-phone">
                <Input id="c-phone" value={cPhone} onChange={(e) => setCPhone(e.target.value)} placeholder="08xxxxxxxxxx" inputMode="tel" autoComplete="tel" required />
              </Field>
              <Field label="Password" htmlFor="c-password" hint="Min. 8 karakter, huruf & angka.">
                <div className="relative">
                  <Input id="c-password" type={showPassword ? "text" : "password"} value={cPassword} onChange={(e) => setCPassword(e.target.value)} placeholder="Buat password" autoComplete="new-password" className="pr-10" required />
                  <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label="Tampilkan password" className="absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-muted hover:bg-primary-soft">
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </Field>
            </div>
            <Field label="Alamat pengiriman" htmlFor="c-address">
              <Textarea id="c-address" value={cAddress} onChange={(e) => setCAddress(e.target.value)} placeholder="Nama jalan, nomor rumah, kelurahan, kota" rows={2} required />
            </Field>
            <Agreement agree={agree} setAgree={setAgree} />
            <Button type="submit" size="lg" className="w-full" disabled={loading}>
              {loading ? <Loader2 className="size-4 animate-spin" /> : <UserPlus className="size-4" />} {loading ? "Membuat akun…" : "Daftar sebagai Pelanggan"}
            </Button>
          </form>
        </TabsContent>

        <TabsContent value="mitra">
          <form onSubmit={submitMitra} className="space-y-3.5" noValidate>
            <div className="grid gap-3.5 sm:grid-cols-2">
              <Field label="Nama pemilik" htmlFor="m-name">
                <Input id="m-name" value={mName} onChange={(e) => setMName(e.target.value)} placeholder="Nama lengkap" autoComplete="name" required />
              </Field>
              <Field label="Nama usaha / toko" htmlFor="m-store">
                <Input id="m-store" value={mStore} onChange={(e) => setMStore(e.target.value)} placeholder="Contoh: Warung Bu Sari" required />
              </Field>
            </div>
            <div className="grid gap-3.5 sm:grid-cols-2">
              <Field label="Email" htmlFor="m-email">
                <Input id="m-email" type="email" value={mEmail} onChange={(e) => setMEmail(e.target.value)} placeholder="usaha@email.com" autoComplete="email" required />
              </Field>
              <Field label="Nomor WhatsApp" htmlFor="m-phone">
                <Input id="m-phone" value={mPhone} onChange={(e) => setMPhone(e.target.value)} placeholder="08xxxxxxxxxx" inputMode="tel" autoComplete="tel" required />
              </Field>
            </div>
            <Field label="Password" htmlFor="m-password" hint="Min. 8 karakter, huruf & angka.">
              <div className="relative">
                <Input id="m-password" type={showPassword ? "text" : "password"} value={mPassword} onChange={(e) => setMPassword(e.target.value)} placeholder="Buat password" autoComplete="new-password" className="pr-10" required />
                <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label="Tampilkan password" className="absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-muted hover:bg-primary-soft">
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </Field>
            <Field label="Alamat usaha" htmlFor="m-location">
              <Input id="m-location" value={mLocation} onChange={(e) => setMLocation(e.target.value)} placeholder="Jalan, nomor, kelurahan, kota" required />
            </Field>
            <div className="rounded-2xl border border-line bg-background p-3.5">
              <p className="mb-2 text-sm font-semibold text-ink">Titik lokasi usaha di peta <span className="font-normal text-muted">(opsional, disarankan)</span></p>
              <MapPicker value={mCoords} onChange={setMCoords} height={230} />
              <p className="mt-2 text-[11px] leading-relaxed text-muted">Jika tidak diatur, lokasi default menggunakan titik tengah Yogyakarta dan dapat diubah nanti di menu Toko.</p>
            </div>
            <Agreement agree={agree} setAgree={setAgree} />
            <Button type="submit" size="lg" className="w-full" disabled={loading}>
              {loading ? <Loader2 className="size-4 animate-spin" /> : <Store className="size-4" />} {loading ? "Membuat akun mitra…" : "Daftar sebagai Mitra"}
            </Button>
            <p className="text-center text-[11px] text-muted">Mitra baru mendapat 80 poin. Langganan TerasPlus/TerasGo dapat dibeli kapan saja dari dashboard mitra.</p>
          </form>
        </TabsContent>
      </Tabs>

      <p className="mt-6 text-center text-sm text-muted">
        Sudah punya akun? <Link href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"} className="font-semibold text-primary hover:underline">Masuk di sini</Link>
      </p>
    </div>
  );
}

function Agreement({ agree, setAgree }: { agree: boolean; setAgree: (v: boolean) => void }) {
  return (
    <label className={cn(
      "flex cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-3 text-sm leading-relaxed transition-colors",
      agree ? "border-primary/30 bg-primary-soft/40 text-ink" : "border-line bg-surface text-muted hover:border-primary/25 hover:bg-background",
    )}>
      <Checkbox checked={agree} onCheckedChange={(v) => setAgree(v === true)} className="mt-0.5" />
      <span>
        Saya setuju dengan syarat layanan dan memahami bahwa data saya diproses untuk menjalankan akun, pesanan, saldo, dan poin di TerasUsaha.
      </span>
    </label>
  );
}
