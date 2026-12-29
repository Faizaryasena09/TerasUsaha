"use client";

import { useEffect, useState } from "react";

function supportsWebGL2(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return !!(window.WebGL2RenderingContext && canvas.getContext("webgl2"));
  } catch {
    return false;
  }
}

export function GameFrame() {
  const [ready, setReady] = useState(false);
  const [supported, setSupported] = useState(true);
  const [force, setForce] = useState(false);

  useEffect(() => {
    setSupported(supportsWebGL2());
    setReady(true);
  }, []);

  if (!ready) {
    return <div className="flex h-[calc(100dvh-57px)] items-center justify-center bg-[#0f1a14] text-sm text-white/70">Memuat...</div>;
  }

  if (!supported && !force) {
    return (
      <div className="flex min-h-[calc(100dvh-57px)] items-center justify-center bg-[#0f1a14] px-4 py-10">
        <div className="w-full max-w-xl rounded-2xl border border-white/10 bg-white/5 p-6 text-white/85">
          <p className="text-xs font-semibold tracking-[0.18em] text-amber-300/90 uppercase">Mode 3D butuh WebGL2</p>
          <h1 className="mt-3 text-2xl font-bold text-white">Browser ini belum mendukung game 3D</h1>
          <p className="mt-3 text-sm leading-6 text-white/70">
            TerasGame versi web memakai Godot 4 (3D) sehingga butuh <span className="font-semibold text-white/90">WebGL2</span>.
            Di browser ini, mode 3D belum bisa dijalankan.
          </p>
          <div className="mt-5 rounded-xl border border-white/10 bg-black/20 p-4 text-sm text-white/75">
            <p className="font-semibold text-white/90">Cara paling gampang:</p>
            <ol className="mt-2 list-decimal space-y-1 pl-5">
              <li>Buka halaman ini di <b>Google Chrome</b> atau <b>Microsoft Edge</b> terbaru.</li>
              <li>Aktifkan <b>Hardware Acceleration</b> lalu restart browser.</li>
            </ol>
          </div>
          <div className="mt-5 flex flex-wrap gap-3">
            <a href="https://www.google.com/chrome/" target="_blank" rel="noreferrer" className="rounded-lg bg-amber-400 px-4 py-2.5 text-sm font-semibold text-[#1a1a14] hover:bg-amber-300">
              Buka Chrome
            </a>
            <button onClick={() => setForce(true)} className="rounded-lg border border-white/15 px-4 py-2.5 text-sm font-semibold text-white/85 hover:bg-white/10">
              Coba tetap buka
            </button>
          </div>
          <p className="mt-4 text-xs text-white/45">Kalau pakai perangkat lama yang tidak support WebGL2, gunakan versi download Windows (jika tersedia).</p>
        </div>
      </div>
    );
  }

  return (
    <iframe
      src="/game/index.html"
      title="Permainan Jelajah Kampung TerasUsaha"
      allow="fullscreen; autoplay"
      className="block h-[calc(100dvh-57px)] w-full bg-black"
    />
  );
}
