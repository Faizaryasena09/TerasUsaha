"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MapPin } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { SITE } from "@/config/site";

const CREDIT = "Web ini dibuat oleh Faiz Resta Aryasena dan Girindhra Luhpari Absullah";

export function SiteFooter() {
  const pathname = usePathname();
  if (pathname.startsWith("/mitra") || pathname.startsWith("/admin")) return null;
  return (
    <footer className="mt-24 border-t border-line bg-surface pb-16 md:pb-0">
      <div className="container-page grid grid-cols-2 gap-x-6 gap-y-10 py-14 md:grid-cols-12">
        <div className="col-span-2 md:col-span-5">
          <Logo />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted">{SITE.description}</p>
          <p className="mt-5 inline-flex items-center gap-1.5 text-xs font-medium text-primary-dark">
            <MapPin className="size-3.5" aria-hidden="true" /> Tumbuh dari {SITE.city}, untuk Indonesia
          </p>
        </div>
        <div className="md:col-span-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink">Jelajahi</p>
          <ul className="mt-4 space-y-2.5 text-sm text-muted">
            <li><Link href="/explore" className="transition-colors hover:text-primary">Semua Produk</Link></li>
            <li><Link href="/explore?category=sayur-bahan-segar" className="transition-colors hover:text-primary">Sayur &amp; Bahan Segar</Link></li>
            <li><Link href="/stores" className="transition-colors hover:text-primary">Direktori Toko Mitra</Link></li>
            <li><Link href="/customer/rewards" className="transition-colors hover:text-primary">Poin &amp; Reward</Link></li>
          </ul>
        </div>
        <div className="md:col-span-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink">Untuk Mitra</p>
          <ul className="mt-4 space-y-2.5 text-sm text-muted">
            <li><Link href="/register?role=mitra" className="transition-colors hover:text-primary">Daftarkan Usaha</Link></li>
            <li><Link href="/mitra/membership" className="transition-colors hover:text-primary">Paket Plus &amp; Go</Link></li>
            <li><Link href="/mitra" className="transition-colors hover:text-primary">Dashboard Mitra</Link></li>
            <li><Link href="/login" className="transition-colors hover:text-primary">Masuk</Link></li>
          </ul>
        </div>
        <div className="col-span-2 md:col-span-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink">Bantuan</p>
          <ul className="mt-4 space-y-2.5 text-sm text-muted">
            <li>{SITE.contact.email}</li>
            <li>WhatsApp {SITE.contact.whatsapp}</li>
            <li>@terasusaha.id</li>
          </ul>
          <p className="mt-3 text-xs leading-relaxed text-muted">Kontak di atas adalah contoh untuk lingkungan demo.</p>
        </div>
      </div>

      <div className="border-t border-line">
        <div className="container-page flex flex-col gap-2 py-5 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
          <span>© {new Date().getFullYear()} {SITE.name}. Seluruh hak dilindungi.</span>
          <span className="order-last sm:order-none">{SITE.tagline}</span>
          <span className="text-[11px] text-muted/90">{CREDIT}</span>
        </div>
      </div>
    </footer>
  );
}
