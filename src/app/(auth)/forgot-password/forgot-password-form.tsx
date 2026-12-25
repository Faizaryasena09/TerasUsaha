"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, KeyRound, Loader2, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { forgotPasswordAction } from "@/actions/auth.actions";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await forgotPasswordAction({ email });
      if (!res.ok) {
        setError(res.error ?? "Permintaan gagal diproses.");
        return;
      }
      setSent(true);
    } catch {
      setError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  if (sent) {
    return (
      <div>
        <div className="grid size-14 place-items-center rounded-2xl bg-primary-light text-primary"><MailCheck className="size-7" /></div>
        <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-ink">Permintaan tercatat</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          Jika email <span className="font-semibold text-ink">{email}</span> terdaftar, permintaan reset password sudah masuk ke antrean admin TerasUsaha.
        </p>
        <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-amber-900">
          Layanan email otomatis belum dikonfigurasi di lingkungan ini, jadi tautan reset tidak dikirim via email. Admin akan menetapkan password sementara secara manual melalui menu <strong>Pengguna</strong> di dashboard admin. Hubungi admin melalui kontak yang tertera di beranda.
        </div>
        <Button asChild size="lg" className="mt-6 w-full"><Link href="/login"><ArrowLeft className="size-4" /> Kembali ke halaman masuk</Link></Button>
      </div>
    );
  }

  return (
    <div>
      <div className="grid size-14 place-items-center rounded-2xl bg-primary-light text-primary"><KeyRound className="size-7" /></div>
      <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-ink">Lupa password?</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted">Masukkan email akun Anda. Permintaan reset akan diteruskan ke admin TerasUsaha.</p>
      {error ? <div role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div> : null}
      <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
        <Field label="Email akun" htmlFor="fp-email">
          <Input id="fp-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@email.com" autoComplete="email" required />
        </Field>
        <Button type="submit" size="lg" className="w-full" disabled={loading}>
          {loading ? <Loader2 className="size-4 animate-spin" /> : <KeyRound className="size-4" />} {loading ? "Mengirim permintaan…" : "Minta Reset Password"}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted">
        Ingat password Anda? <Link href="/login" className="font-semibold text-primary hover:underline">Masuk</Link>
      </p>
    </div>
  );
}
