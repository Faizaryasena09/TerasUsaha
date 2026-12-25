"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RefreshCw, Home } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[TerasUsaha] Page error:", error);
  }, [error]);
  return (
    <div className="container-page grid min-h-[55vh] place-items-center py-16 text-center">
      <div>
        <p className="font-display text-6xl font-extrabold text-primary-light">Ups!</p>
        <h1 className="mt-2 font-display text-2xl font-extrabold text-ink">Terjadi kendala saat memuat halaman</h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted">
          Silakan coba muat ulang. Bila masalah berlanjut, periksa koneksi atau hubungi admin TerasUsaha.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button onClick={reset}><RefreshCw className="size-4" /> Coba Lagi</Button>
          <Button asChild variant="outline"><Link href="/"><Home className="size-4" /> Beranda</Link></Button>
        </div>
      </div>
    </div>
  );
}
