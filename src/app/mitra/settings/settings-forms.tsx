"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Bot, CheckCircle2, KeyRound, Loader2, Save, ShieldCheck, User as UserIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Textarea } from "@/components/ui/input";
import { PageHeading } from "@/components/dashboard/dashboard-shell";
import { changePasswordAction, updateProfileAction } from "@/actions/auth.actions";
import { formatDate, formatNumber, formatRupiah } from "@/lib/format";

const PLAN_LABEL: Record<string, string> = { reguler: "Reguler", plus: "TerasUsaha Plus", go: "TerasUsaha Go" };

export function SettingsForms({
  initial,
  account,
  ai,
}: {
  initial: { name: string; phone: string; address: string };
  account: {
    email: string;
    createdAt: string;
    hasPassword: boolean;
    googleConnected: boolean;
    balance: number;
    points: number;
    plan: string;
  };
  ai: { used: number; limit: number; remaining: number; configured: boolean };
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
    <div>
      <PageHeading
        title="Pengaturan Akun"
        description="Kelola data pemilik, keamanan akun, dan pantau pemakaian fitur AI Koki."
        actions={<Badge variant={account.plan === "reguler" ? "muted" : "default"}>Paket {PLAN_LABEL[account.plan] ?? account.plan}</Badge>}
      />

      <div className="grid gap-5 lg:grid-cols-[1fr_360px] lg:items-start">
        <div className="space-y-5">
          <form onSubmit={(e) => void saveProfile(e)} className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)] sm:p-6">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
              <UserIcon className="size-5 text-primary" /> Data Pemilik
            </h2>
            <p className="mt-1 text-sm text-muted">Nomor WhatsApp di sini dapat berbeda dengan nomor toko yang tampil ke pembeli (atur di menu Toko).</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label="Nama Lengkap" htmlFor="mitra-name" className="sm:col-span-2">
                <Input id="mitra-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required autoComplete="name" />
              </Field>
              <Field label="Nomor WhatsApp Pribadi" htmlFor="mitra-phone">
                <Input id="mitra-phone" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={20} required inputMode="tel" autoComplete="tel" />
              </Field>
              <Field label="Email" htmlFor="mitra-email" hint="Email tidak dapat diubah sendiri.">
                <Input id="mitra-email" value={account.email} disabled readOnly />
              </Field>
              <Field label="Alamat Pemilik" htmlFor="mitra-address" className="sm:col-span-2" hint="Alamat ini tidak tampil di halaman toko publik.">
                <Textarea id="mitra-address" value={address} onChange={(e) => setAddress(e.target.value)} maxLength={300} rows={2} />
              </Field>
            </div>
            {profileError ? (
              <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs leading-relaxed text-red-700">{profileError}</p>
            ) : null}
            <Button type="submit" className="mt-4" disabled={savingProfile}>
              {savingProfile ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
              {savingProfile ? "Menyimpan…" : "Simpan Data Pemilik"}
            </Button>
          </form>

          <form onSubmit={(e) => void savePassword(e)} className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)] sm:p-6">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
              <KeyRound className="size-5 text-primary" /> Ubah Password
            </h2>
            <p className="mt-1 text-sm text-muted">
              {account.hasPassword
                ? "Gunakan password yang kuat dan tidak dipakai di layanan lain."
                : "Akun Anda masuk lewat Google dan belum memiliki password. Atur password agar dapat masuk dengan email juga."}
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {account.hasPassword ? (
                <Field label="Password Saat Ini" htmlFor="mitra-current-password" className="sm:col-span-2">
                  <Input id="mitra-current-password" type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} autoComplete="current-password" required />
                </Field>
              ) : null}
              <Field label="Password Baru" htmlFor="mitra-new-password" hint="Minimal 8 karakter.">
                <Input id="mitra-new-password" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" required minLength={8} />
              </Field>
              <Field label="Ulangi Password Baru" htmlFor="mitra-confirm-password">
                <Input id="mitra-confirm-password" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} autoComplete="new-password" required minLength={8} />
              </Field>
            </div>
            {passwordError ? (
              <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs leading-relaxed text-red-700">{passwordError}</p>
            ) : null}
            <Button type="submit" variant="outline" className="mt-4" disabled={savingPassword}>
              {savingPassword ? <Loader2 className="size-4 animate-spin" /> : <ShieldCheck className="size-4" />}
              {savingPassword ? "Mengubah…" : "Ubah Password"}
            </Button>
          </form>
        </div>

        <aside className="space-y-5 lg:sticky lg:top-24">
          <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)]">
            <h2 className="font-display text-lg font-bold text-ink">Informasi Akun</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted">Bergabung</dt>
                <dd className="font-semibold text-ink">{formatDate(account.createdAt)}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted">Paket</dt>
                <dd className="font-semibold text-ink">{PLAN_LABEL[account.plan] ?? account.plan}</dd>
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
            </dl>
            <div className="mt-4 flex flex-col gap-2">
              <Button asChild variant="outline" size="sm">
                <Link href="/mitra/membership">Kelola Langganan</Link>
              </Button>
              <Button asChild variant="ghost" size="sm">
                <Link href="/customer/wallet">Dompet &amp; Top Up Saldo</Link>
              </Button>
            </div>
          </section>

          <section className="rounded-2xl border border-line bg-primary-soft p-5">
            <h2 className="flex items-center gap-2 font-display font-bold text-primary-dark">
              <Bot className="size-4" /> AI Koki Hari Ini
            </h2>
            <p className="mt-2 font-display text-2xl font-extrabold text-primary-dark">
              {ai.used}
              <span className="text-base font-bold text-primary-dark/70"> / {ai.limit} panggilan</span>
            </p>
            <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-white">
              <div className="h-full rounded-full bg-primary" style={{ width: `${ai.limit > 0 ? Math.min(100, Math.round((ai.used / ai.limit) * 100)) : 0}%` }} />
            </div>
            <p className="mt-2 text-xs leading-relaxed text-primary-dark/85">
              Sisa kuota hari ini: <strong>{ai.remaining}</strong> panggilan. Kuota direset setiap hari (WIB) dan hanya terpakai bila AI berhasil menjawab.
            </p>
            {!ai.configured ? (
              <p className="mt-2 rounded-lg bg-amber-100 px-2.5 py-1.5 text-[11px] leading-relaxed text-amber-900">
                Integrasi Gemini belum dikonfigurasi di server, sehingga AI Koki belum dapat menjawab.
              </p>
            ) : null}
          </section>
        </aside>
      </div>
    </div>
  );
}
