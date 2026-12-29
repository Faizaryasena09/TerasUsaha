import { existsSync } from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Dunia TerasUsaha" };

export default async function DuniaPage() {
  await requireUser("/jelajah/world");
  const tersedia = existsSync(path.join(process.cwd(), "public", "game", "index.html"));

  return (
    <main className="min-h-dvh bg-[#0f1a14]">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
        <div className="flex items-center gap-3">
          <Link href="/" className="rounded-md border border-white/15 px-3 py-2 text-sm font-semibold text-white/90 transition hover:bg-white/10">
            Kembali ke Website
          </Link>
          <p className="text-sm font-semibold text-white/80">Jelajah Kampung TerasUsaha</p>
        </div>
        <p className="hidden text-xs text-white/55 sm:block">Progres tersimpan di akunmu</p>
      </div>
      {tersedia ? (
        <iframe
          src="/game/index.html"
          title="Permainan Jelajah Kampung TerasUsaha"
          allow="fullscreen; autoplay"
          className="block h-[calc(100dvh-57px)] w-full bg-black"
        />
      ) : (
        <div className="p-6">
          <p className="rounded-lg border border-white/10 bg-white/5 p-6 text-sm text-white/75">
            Berkas permainan belum tersedia. Pengelola perlu mengekspor proyek Godot (preset Web) ke folder public/game.
          </p>
        </div>
      )}
    </main>
  );
}
