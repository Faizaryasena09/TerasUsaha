"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Eye, EyeOff, Loader2, LogIn, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { loginAction } from "@/actions/auth.actions";
import { DEMO_LOGIN_ACCOUNTS } from "@/constants/demo";

const ERROR_MESSAGES: Record<string, string> = {
  google_not_configured: "Login Google belum dikonfigurasi di lingkungan ini. Gunakan email & password atau akun demo.",
  google_state_invalid: "Sesi login Google kedaluwarsa. Silakan coba lagi.",
  google_failed: "Login Google gagal. Silakan coba lagi atau gunakan email & password.",
  google_token_failed: "Google menolak permintaan token. Coba lagi.",
  google_profile_failed: "Profil Google tidak dapat dibaca. Coba lagi.",
  google_email_unverified: "Email Google Anda belum terverifikasi.",
};

export function LoginForm({ next, googleConfigured, errorCode }: { next: string; googleConfigured: boolean; errorCode?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState(errorCode ? ERROR_MESSAGES[errorCode] ?? "Login Google gagal." : "");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    setLoading(true);
    try {
      const res = await loginAction({ email, password, next: next || null });
      if (!res.ok) {
        setFormError(res.error ?? "Login gagal.");
        return;
      }
      toast.success(res.message ?? "Berhasil masuk.");
      router.push(res.data?.redirectTo ?? "/");
      router.refresh();
    } catch {
      setFormError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(account: (typeof DEMO_LOGIN_ACCOUNTS)[number]) {
    setEmail(account.email);
    setPassword(account.password);
    setFormError("");
    toast.info(`Akun demo ${account.role} diisi. Klik "Masuk" untuk melanjutkan.`);
  }

  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-widest text-primary">Selamat datang kembali</p>
      <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-ink">Masuk ke TerasUsaha</h1>
      <p className="mt-2 text-sm text-muted">Kelola pesanan, saldo, poin, atau usaha Anda dari satu tempat.</p>

      {formError ? (
        <div role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{formError}</div>
      ) : null}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
        <Field label="Email" htmlFor="login-email">
          <Input id="login-email" type="email" autoComplete="email" required placeholder="nama@email.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Password" htmlFor="login-password">
          <div className="relative">
            <Input id="login-password" type={showPassword ? "text" : "password"} autoComplete="current-password" required placeholder="Masukkan password" value={password} onChange={(e) => setPassword(e.target.value)} className="pr-11" />
            <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"} className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-muted hover:bg-primary-soft">
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </Field>
        <div className="flex justify-end">
          <Link href="/forgot-password" className="text-xs font-semibold text-primary hover:underline">Lupa password?</Link>
        </div>
        <Button type="submit" size="lg" className="w-full" disabled={loading}>
          {loading ? <Loader2 className="size-4 animate-spin" /> : <LogIn className="size-4" />} {loading ? "Memeriksa…" : "Masuk"}
        </Button>
      </form>

      <div className="my-5 flex items-center gap-3 text-xs text-muted">
        <span className="h-px flex-1 bg-line" /> atau <span className="h-px flex-1 bg-line" />
      </div>

      {googleConfigured ? (
        <Button asChild variant="outline" size="lg" className="w-full">
          <a href={`/api/auth/google?next=${encodeURIComponent(next || "/")}`}>
            <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.56c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.56-2.76c-.98.66-2.23 1.06-3.72 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.84 14.11A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.44.34-2.11V7.05H2.18A11 11 0 0 0 1 12c0 1.77.42 3.45 1.18 4.95l3.66-2.84z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.05l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z"/></svg>
            Masuk dengan Google
          </a>
        </Button>
      ) : (
        <div>
          <Button type="button" variant="outline" size="lg" className="w-full" disabled>
            <svg viewBox="0 0 24 24" className="size-4 opacity-60" aria-hidden="true"><path fill="#9AA39D" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.56c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#9AA39D" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.56-2.76c-.98.66-2.23 1.06-3.72 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"/><path fill="#9AA39D" d="M5.84 14.11A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.44.34-2.11V7.05H2.18A11 11 0 0 0 1 12c0 1.77.42 3.45 1.18 4.95l3.66-2.84z"/><path fill="#9AA39D" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.05l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z"/></svg>
            Masuk dengan Google
          </Button>
          <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-800">
            Login Google belum dikonfigurasi di lingkungan ini (GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET belum diisi). Gunakan email & password.
          </p>
        </div>
      )}

      <p className="mt-6 text-center text-sm text-muted">
        Belum punya akun?{" "}
        <Link href={next ? `/register?next=${encodeURIComponent(next)}` : "/register"} className="font-semibold text-primary hover:underline">Daftar sekarang</Link>
        {" · "}
        <Link href={next ? `/register?role=mitra&next=${encodeURIComponent(next)}` : "/register?role=mitra"} className="font-semibold text-primary hover:underline">Daftar sebagai mitra</Link>
      </p>

      <div className="mt-7 rounded-2xl border border-dashed border-line bg-background p-4">
        <div className="flex items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-muted"><Wand2 className="size-3.5" /> Akun demo</p>
          <span className="text-[10px] text-muted">Klik untuk mengisi form</span>
        </div>
        <div className="mt-2.5 grid gap-1.5 sm:grid-cols-2">
          {DEMO_LOGIN_ACCOUNTS.map((acc) => (
            <button
              key={acc.email}
              type="button"
              onClick={() => fillDemo(acc)}
              className="rounded-xl border border-line bg-surface px-3 py-2 text-left transition hover:border-primary/40 hover:bg-primary-soft"
            >
              <span className="block text-xs font-bold text-ink">{acc.role}</span>
              <span className="block truncate text-[11px] text-muted">{acc.hint}</span>
            </button>
          ))}
        </div>
        <p className="mt-2.5 text-[11px] leading-relaxed text-muted">
          Akun demo hanya tersedia saat data seed dibuat (SEED_DEMO bukan &ldquo;false&rdquo;). Jangan gunakan di produksi.
        </p>
      </div>
    </div>
  );
}
