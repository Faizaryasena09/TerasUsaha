"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AtSign, Mail, MapPin, MessageCircle } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { SITE } from "@/config/site";

export function SiteFooter() {
  const pathname = usePathname();
  if (pathname.startsWith("/mitra") || pathname.startsWith("/admin")) return null;
  return (
    <footer className="mt-20 border-t border-line bg-surface">
      <div className="container-page grid gap-10 py-12 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted">
            {SITE.description}
          </p>
          <p className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-xs font-medium text-primary-dark">
            <MapPin className="size-3.5" /> Tumbuh dari {SITE.city}, untuk Indonesia
          </p>
        </div>
        <div>
          <p className="font-display text-sm font-bold text-ink">Jelajahi</p>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li><Link href="/explore" className="hover:text-primary">Semua Produk</Link></li>
            <li><Link href="/explore?category=sayur-bahan-segar" className="hover:text-primary">Sayur & Bahan Segar</Link></li>
            <li><Link href="/stores" className="hover:text-primary">Direktori Toko Mitra</Link></li>
            <li><Link href="/customer/rewards" className="hover:text-primary">Poin & Reward</Link></li>
          </ul>
        </div>
        <div>
          <p className="font-display text-sm font-bold text-ink">Untuk Mitra</p>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li><Link href="/register?role=mitra" className="hover:text-primary">Daftarkan Usaha</Link></li>
            <li><Link href="/mitra/membership" className="hover:text-primary">Paket Plus & Go</Link></li>
            <li><Link href="/mitra" className="hover:text-primary">Dashboard Mitra</Link></li>
            <li><Link href="/login" className="hover:text-primary">Masuk</Link></li>
          </ul>
        </div>
        <div>
          <p className="font-display text-sm font-bold text-ink">Bantuan</p>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li className="flex items-center gap-2"><Mail className="size-4" /> {SITE.contact.email}</li>
            <li className="flex items-center gap-2"><MessageCircle className="size-4" /> WhatsApp {SITE.contact.whatsapp}</li>
            <li className="flex items-center gap-2"><AtSign className="size-4" /> @terasusaha.id</li>
          </ul>
          <p className="mt-3 text-xs text-muted">Kontak di atas adalah contoh untuk lingkungan demo.</p>
        </div>
      </div>
      <div className="border-t border-line">
        <div className="container-page flex flex-col items-center justify-between gap-2 py-5 text-xs text-muted sm:flex-row">
          <span>© {new Date().getFullYear()} {SITE.name}. Seluruh hak dilindungi.</span>
          <span>{SITE.tagline}</span>
        </div>
      </div>
    </footer>
  );
}
