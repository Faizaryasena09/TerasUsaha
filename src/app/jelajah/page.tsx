import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Jelajahi Dunia TerasUsaha" };

const FITUR = [
  { judul: "Jelajahi desa", isi: "Berjalan bebas, datangi pasar, dan ngobrol dengan warga." },
  { judul: "Kelola warung", isi: "Beli bahan, masak, tentukan harga, lalu layani pelanggan." },
  { judul: "Misi dan progres", isi: "Ikuti misi usaha sambil menjelajah. Progres tersimpan di akunmu." },
];

export default async function JelajahPage() {
  await requireUser("/jelajah");
  return (
    <main className="container-page py-12 lg:py-16">
      <h1 className="max-w-2xl text-3xl font-bold text-ink sm:text-4xl">Selamat Datang di Dunia TerasUsaha</h1>
      <p className="mt-4 max-w-xl text-muted">
        Jelajahi desa, temukan peluang, kenali para pelaku UMKM, dan bangun usahamu sendiri.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button asChild>
          <Link href="/jelajah/main">Masuk ke Dunia</Link>
        </Button>
        <Button asChild variant="ghost">
          <a href="#tentang">Pelajari Permainan</a>
        </Button>
      </div>

      <section id="tentang" className="mt-14 grid gap-6 border-t border-line pt-8 sm:grid-cols-3">
        {FITUR.map((f) => (
          <div key={f.judul}>
            <h2 className="font-semibold text-ink">{f.judul}</h2>
            <p className="mt-2 text-sm text-muted">{f.isi}</p>
          </div>
        ))}
      </section>
      <p className="mt-8 text-sm text-muted">Permainan memakai keyboard dan mouse, jadi buka lewat komputer atau laptop.</p>
    </main>
  );
}
