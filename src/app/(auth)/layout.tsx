import Link from "next/link";
import { ArrowLeft, BadgeCheck, ChefHat, Gift, ShieldCheck, Wallet } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { SITE } from "@/config/site";

const CREDIT = "Web ini dibuat oleh Faiz Resta Aryasena dan Girindhra Luhpari Absullah";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-[calc(100dvh-4rem)] lg:grid-cols-[0.95fr_1.05fr]">
      <aside className="relative hidden overflow-hidden bg-primary-dark p-10 text-white lg:flex lg:flex-col lg:justify-between">
        <div>
          <Link href="/" className="inline-flex items-center gap-2.5 rounded-lg">
            <span className="grid size-10 place-items-center rounded-lg bg-white">
              <svg viewBox="0 0 64 64" className="size-9" aria-hidden="true">
                <path d="M14 36 32 16l18 20v3H14z" fill="#166534" />
                <path d="M19 41h26v7H19z" fill="#E9A23B" />
                <path d="M27 48V37a5 5 0 0 1 10 0v11z" fill="#166534" />
                <circle cx="46" cy="19" r="5" fill="#E9A23B" />
              </svg>
            </span>
            <span className="font-display text-2xl font-extrabold tracking-tight">TerasUsaha</span>
          </Link>
          <p className="mt-16 text-[11px] font-semibold uppercase tracking-[0.18em] text-amber-200">Untuk Pelanggan &amp; Mitra</p>
          <h1 className="mt-4 max-w-md font-display text-[2.5rem] font-extrabold leading-[1.12] tracking-[-0.03em]">
            Setiap usaha punya cerita. Setiap usaha punya tempat untuk tumbuh.
          </h1>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-emerald-50/80">{SITE.tagline}</p>
          <ul className="mt-10 max-w-md divide-y divide-white/15 border-y border-white/15 text-sm">
            {[
              { icon: Wallet, title: "Saldo & pembayaran transparan", desc: "Top up saldo, bayar pesanan, dan pantau setiap transaksi." },
              { icon: Gift, title: "Poin loyalitas untuk semua", desc: "Pembeli +5 poin/porsi, mitra +10 poin/porsi saat pesanan selesai." },
              { icon: ShieldCheck, title: "Aman & terkendali", desc: "Stok dan saldo diproses atomik di server, tanpa dobel potong." },
              { icon: ChefHat, title: "AI Koki", desc: "Rekomendasi menu dan ide resep dari bahan di dapur." },
            ].map((f) => (
              <li key={f.title} className="flex gap-4 py-4">
                <f.icon className="mt-0.5 size-5 shrink-0 text-amber-300" aria-hidden="true" />
                <span>
                  <span className="block font-semibold text-white">{f.title}</span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-emerald-50/70">{f.desc}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="mt-10">
          <div className="flex items-center justify-between text-xs text-emerald-50/70">
            <Link href="/" className="inline-flex items-center gap-1.5 transition-colors hover:text-white">
              <ArrowLeft className="size-3.5" aria-hidden="true" /> Kembali ke beranda
            </Link>
            <span className="inline-flex items-center gap-1">
              <BadgeCheck className="size-3.5" aria-hidden="true" /> Marketplace UMKM Lokal
            </span>
          </div>
          {/* Kredit pembuat: halus, menyatu dengan panel */}
          <p className="mt-4 border-t border-white/10 pt-3 text-[10px] leading-relaxed text-emerald-50/50">{CREDIT}</p>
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
