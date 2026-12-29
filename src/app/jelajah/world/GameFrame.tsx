"use client";

export function GameFrame() {
  return (
    <iframe
      src="/game/index.html"
      title="Permainan Jelajah Kampung TerasUsaha"
      allow="fullscreen; autoplay"
      className="block h-[calc(100dvh-57px)] w-full bg-black"
    />
  );
}
