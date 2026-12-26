import type { Metadata } from "next";
import Link from "next/link";
import { LogIn, QrCode, Stamp, UserPlus, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Member TerasUsaha" };

export default function MemberLandingPage() {
  const next = encodeURIComponent("/customer/stamps");
  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
        <Link href="/" className="text-sm font-semibold text-primary hover:underline">TerasUsaha</Link>
        <div className="mt-6 rounded-3xl border border-line bg-surface p-6 shadow-[var(--shadow-soft)] sm:p-8">
          <p className="flex items-center gap-2 text-sm font-medium text-muted">
            <Stamp className="size-4 text-primary" /> Member & Stempel
          </p>
          <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">Cek stempel Anda</h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
            Masuk untuk melihat kartu stempel Anda. Belum punya akun? Daftar dulu, lalu stempel belanja Anda bisa langsung tercatat ke akun yang sama.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href={`/login?next=${next}`}><LogIn className="size-4" /> Masuk</Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href={`/register?next=${next}`}><UserPlus className="size-4" /> Daftar akun baru</Link>
            </Button>
          </div>

          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl bg-background p-4">
              <p className="font-display font-bold text-ink">Sudah punya akun?</p>
              <p className="mt-1 text-sm leading-relaxed text-muted">Masuk, lalu Anda akan langsung diarahkan ke halaman stempel member Anda.</p>
            </div>
            <div className="rounded-2xl bg-background p-4">
              <p className="font-display font-bold text-ink">Belum punya akun?</p>
              <p className="mt-1 text-sm leading-relaxed text-muted">Daftar sebagai pelanggan. Setelah itu Anda bisa menunjukkan QR member ke kasir untuk dapat stempel.</p>
            </div>
          </div>

          <div className="mt-6 rounded-2xl border border-dashed border-line px-4 py-4 text-sm leading-relaxed text-muted">
            <p className="flex items-center gap-2 font-semibold text-ink"><KeyRound className="size-4 text-primary" /> Lupa kata sandi?</p>
            <p className="mt-1">Minta bantuan kasir atau admin untuk reset kata sandi. Siapkan nomor HP terdaftar atau kode member Anda.</p>
            <Button asChild variant="outline" size="sm" className="mt-3">
              <Link href="/forgot-password">Minta reset kata sandi</Link>
            </Button>
          </div>

          <p className="mt-6 flex items-start gap-2 text-xs leading-relaxed text-muted">
            <QrCode className="mt-0.5 size-4 shrink-0 text-primary" />
            Jika Anda memindai QR member pribadi, Anda akan diarahkan ke halaman stempel milik Anda sendiri setelah masuk.
          </p>
        </div>
      </div>
    </main>
  );
}
