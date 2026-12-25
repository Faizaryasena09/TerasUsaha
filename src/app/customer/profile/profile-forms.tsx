"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckCircle2, KeyRound, Loader2, Save, ShieldCheck, User as UserIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { changePasswordAction, updateProfileAction } from "@/actions/auth.actions";
import { ROLE_LABEL, type UserRole } from "@/constants/status";
import { formatDate, formatNumber, formatRupiah } from "@/lib/format";

export function ProfileForms({
  initial,
  account,
}: {
  initial: { name: string; phone: string; address: string };
  account: {
    email: string;
    role: UserRole;
    createdAt: string;
    balance: number;
    points: number;
    hasPassword: boolean;
    googleConnected: boolean;
  };
}) {
  const router = useRouter();
  const [name, setName] = useState(initial.name);
  const [phone, setPhone] = useState(initial.phone);
  const [address, setAddress] = useState(initial.address);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState("");

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileError("");
    if (name.trim().length < 2) {
      setProfileError("Nama lengkap minimal 2 karakter.");
      return;
    }
    if (phone.trim().length < 8) {
      setProfileError("Nomor WhatsApp tidak valid (minimal 8 digit).");
      return;
    }
    setSavingProfile(true);
    try {
      const res = await updateProfileAction({ name: name.trim(), phone: phone.trim(), address: address.trim() });
      if (!res.ok) {
        setProfileError(res.error ?? "Gagal menyimpan profil.");
        toast.error(res.error ?? "Gagal menyimpan profil.");
        return;
      }
      toast.success(res.message ?? "Profil berhasil diperbarui.");
      router.refresh();
    } catch {
      setProfileError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function savePassword(e: React.FormEvent) {
    e.preventDefault();
    setPasswordError("");
    if (newPassword.length < 8) {
      setPasswordError("Password baru minimal 8 karakter.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("Konfirmasi password baru tidak sama.");
      return;
    }
    setSavingPassword(true);
    try {
      const res = await changePasswordAction({ currentPassword, newPassword });
      if (!res.ok) {
        setPasswordError(res.error ?? "Gagal mengubah password.");
        toast.error(res.error ?? "Gagal mengubah password.");
        return;
      }
      toast.success(res.message ?? "Password berhasil diubah.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      router.refresh();
    } catch {
      setPasswordError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_360px] lg:items-start">
      <div className="space-y-5">
        {/* Form profil */}
        <form onSubmit={(e) => void saveProfile(e)} className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)] sm:p-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
            <UserIcon className="size-5 text-primary" /> Data Diri &amp; Alamat
          </h2>
          <p className="mt-1 text-sm text-muted">Data ini dipakai untuk pengiriman pesanan dan dihubungi oleh mitra.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Nama Lengkap" htmlFor="profile-name" className="sm:col-span-2">
              <Input id="profile-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required autoComplete="name" />
            </Field>
            <Field label="Nomor WhatsApp" htmlFor="profile-phone">
              <Input id="profile-phone" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={20} required inputMode="tel" autoComplete="tel" placeholder="08xxxxxxxxxx" />
            </Field>
            <Field label="Email" htmlFor="profile-email" hint="Email tidak dapat diubah sendiri. Hubungi admin bila perlu.">
              <Input id="profile-email" value={account.email} disabled readOnly />
            </Field>
            <Field label="Alamat Pengiriman" htmlFor="profile-address" className="sm:col-span-2" hint="Sertakan nama jalan, nomor rumah, RT/RW, kelurahan, dan patokan bila perlu.">
              <Textarea id="profile-address" value={address} onChange={(e) => setAddress(e.target.value)} maxLength={300} rows={3} autoComplete="street-address" />
            </Field>
          </div>
          {profileError ? (
            <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs leading-relaxed text-red-700">
              {profileError}
            </p>
          ) : null}
          <Button type="submit" className="mt-4" disabled={savingProfile}>
            {savingProfile ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
            {savingProfile ? "Menyimpan…" : "Simpan Perubahan"}
          </Button>
        </form>

        {/* Ubah password */}
        <form onSubmit={(e) => void savePassword(e)} className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)] sm:p-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
            <KeyRound className="size-5 text-primary" /> Ubah Password
          </h2>
          <p className="mt-1 text-sm text-muted">
            {account.hasPassword
              ? "Masukkan password saat ini, lalu tentukan password baru minimal 8 karakter."
              : "Akun Anda masuk melalui Google dan belum memiliki password. Atur password di sini agar dapat masuk dengan email juga."}
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {account.hasPassword ? (
              <Field label="Password Saat Ini" htmlFor="current-password" className="sm:col-span-2">
                <Input
                  id="current-password"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />
              </Field>
            ) : null}
            <Field label="Password Baru" htmlFor="new-password" hint="Minimal 8 karakter, gunakan kombinasi huruf & angka.">
              <Input
                id="new-password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
                required
                minLength={8}
              />
            </Field>
            <Field label="Ulangi Password Baru" htmlFor="confirm-password">
              <Input
                id="confirm-password"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
                required
                minLength={8}
              />
            </Field>
          </div>
          {passwordError ? (
            <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs leading-relaxed text-red-700">
              {passwordError}
            </p>
          ) : null}
          <Button type="submit" variant="outline" className="mt-4" disabled={savingPassword}>
            {savingPassword ? <Loader2 className="size-4 animate-spin" /> : <ShieldCheck className="size-4" />}
            {savingPassword ? "Mengubah…" : "Ubah Password"}
          </Button>
        </form>
      </div>

      {/* Info akun */}
      <aside className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)] lg:sticky lg:top-24">
        <h2 className="font-display text-lg font-bold text-ink">Informasi Akun</h2>
        <dl className="mt-4 space-y-3 text-sm">
          <div className="flex items-center justify-between gap-2">
            <dt className="text-muted">Peran</dt>
            <dd>
              <Badge variant="outline">{ROLE_LABEL[account.role]}</Badge>
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-muted">Bergabung</dt>
            <dd className="font-semibold text-ink">{formatDate(account.createdAt)}</dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-muted">Saldo</dt>
            <dd className="font-semibold text-ink">{formatRupiah(account.balance)}</dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-muted">Poin</dt>
            <dd className="font-semibold text-ink">{formatNumber(account.points)} poin</dd>
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-line pt-3">
            <dt className="text-muted">Login Google</dt>
            <dd>
              {account.googleConnected ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 className="size-3.5" /> Terhubung
                </span>
              ) : (
                <span className="text-xs text-muted">Belum terhubung</span>
              )}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-muted">Password</dt>
            <dd>
              {account.hasPassword ? (
                <span className="text-xs font-semibold text-emerald-700">Sudah diatur</span>
              ) : (
                <span className="text-xs text-muted">Belum diatur</span>
              )}
            </dd>
          </div>
        </dl>
        <div className="mt-4 flex flex-col gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/customer/wallet">Kelola Dompet &amp; Top Up</Link>
          </Button>
          <Button asChild variant="ghost" size="sm">
            <Link href="/customer/orders">Lihat Pesanan Saya</Link>
          </Button>
        </div>
        <p className="mt-4 rounded-xl bg-background px-3.5 py-2.5 text-[11px] leading-relaxed text-muted">
          Lupa password dan tidak dapat masuk? Ajukan reset melalui halaman <Link href="/forgot-password" className="font-semibold text-primary underline">Lupa Password</Link>; admin akan memprosesnya secara manual.
        </p>
      </aside>
    </div>
  );
}
