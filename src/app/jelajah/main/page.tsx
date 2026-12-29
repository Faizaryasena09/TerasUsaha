import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Mulai Jelajah Kampung" };

export default async function PilihModePage() {
  await requireUser("/jelajah/main");

  return (
    <main className="container-page py-12">
      <h1 className="text-2xl font-bold text-ink">Siap menjelajah kampung?</h1>
      <p className="mt-2 max-w-xl text-muted">
        Jalani kehidupan desa, ikuti misi usaha, kelola warung, dan bangun usahamu dari nol. Progres tersimpan di akunmu.
      </p>
      <div className="mt-8 max-w-xl rounded-xl border border-line bg-primary-soft p-6">
        <h2 className="text-xl font-bold text-ink">Mode Santai</h2>
        <p className="mt-3 text-sm text-muted">
          Jelajahi desa dengan kamera mengikuti karaktermu, temui warga, selesaikan misi, dan kembangkan warung dengan ritmemu sendiri.
        </p>
        <Button asChild className="mt-6">
          <Link href="/jelajah/world">Mulai Bermain</Link>
        </Button>
      </div>
    </main>
  );
}
