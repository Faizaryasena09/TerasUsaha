import Link from "next/link";
import { Home, Search } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="container-page grid min-h-[55vh] place-items-center py-16 text-center">
      <div>
        <p className="font-display text-7xl font-extrabold text-primary-light">404</p>
        <h1 className="mt-2 font-display text-2xl font-extrabold text-ink">Halaman tidak ditemukan</h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted">
          Halaman yang Anda cari mungkin sudah dipindahkan, atau toko ini belum memiliki halaman eksklusif aktif.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button asChild><Link href="/"><Home className="size-4" /> Kembali ke Beranda</Link></Button>
          <Button asChild variant="outline"><Link href="/explore"><Search className="size-4" /> Jelajahi Produk</Link></Button>
        </div>
      </div>
    </div>
  );
}
