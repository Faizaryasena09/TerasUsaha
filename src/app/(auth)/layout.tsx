import Link from "next/link";
import { ArrowLeft, BadgeCheck, Gift, ShieldCheck, Sparkles, Wallet } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { SITE } from "@/config/site";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-[calc(100dvh-4rem)] lg:grid-cols-[0.95fr_1.05fr]">
      <aside className="relative hidden overflow-hidden bg-primary-dark p-10 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute -left-24 -top-24 size-96 rounded-full bg-primary/60 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -right-16 size-96 rounded-full bg-accent/20 blur-3xl" />
        <div className="relative">
          <Link href="/" className="inline-flex items-center gap-2.5 rounded-xl">
            <span className="grid size-10 place-items-center rounded-xl bg-white">
              <svg viewBox="0 0 64 64" className="size-9" aria-hidden="true">
                <path d="M14 36 32 16l18 20v3H14z" fill="#166534" />
                <path d="M19 41h26v7H19z" fill="#E9A23B" />
                <path d="M27 48V37a5 5 0 0 1 10 0v11z" fill="#166534" />
                <circle cx="46" cy="19" r="5" fill="#E9A23B" />
              </svg>
            </span>
            <span className="font-display text-2xl font-extrabold tracking-tight">TerasUsaha</span>
          </Link>
          <h1 className="mt-16 max-w-md font-display text-4xl font-extrabold leading-[1.15] tracking-tight">
            Setiap usaha punya cerita. Setiap usaha punya tempat untuk tumbuh.
          </h1>
          <p className="mt-4 max-w-sm text-emerald-50/80">{SITE.tagline}</p>
          <ul className="mt-10 space-y-4 text-sm">
            {[
              { icon: Wallet, title: "Saldo & pembayaran transparan", desc: "Top up saldo, bayar pesanan, dan pantau setiap transaksi." },
              { icon: Gift, title: "Poin loyalitas untuk semua", desc: "Pembeli +5 poin/porsi, mitra +10 poin/porsi saat pesanan selesai." },
              { icon: ShieldCheck, title: "Aman & terkendali", desc: "Stok dan saldo diproses atomik di server — tanpa dobel potong." },
              { icon: Sparkles, title: "AI Koki", desc: "Rekomendasi menu dan ide resep dari bahan di dapur." },
            ].map((f) => (
              <li key={f.title} className="flex gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/10 text-amber-300"><f.icon className="size-5" /></span>
                <span>
                  <span className="block font-semibold">{f.title}</span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-emerald-50/70">{f.desc}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="relative flex items-center justify-between text-xs text-emerald-50/60">
          <Link href="/" className="inline-flex items-center gap-1.5 hover:text-white"><ArrowLeft className="size-3.5" /> Kembali ke beranda</Link>
          <span className="inline-flex items-center gap-1"><BadgeCheck className="size-3.5" /> Marketplace UMKM Lokal</span>
        </div>
      </aside>
      <section className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-6 flex justify-center lg:hidden">
            <Logo />
          </div>
          {children}
        </div>
      </section>
    </div>
  );
}
