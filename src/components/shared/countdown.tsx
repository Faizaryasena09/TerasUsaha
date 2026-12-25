"use client";

import { useEffect, useState } from "react";

/** Hitung mundur ke waktu ISO tertentu (mis. batas pembayaran 30 menit). */
export function Countdown({
  to,
  className,
  expiredLabel = "Waktu habis",
}: {
  to: string;
  className?: string;
  expiredLabel?: string;
}) {
  const [remaining, setRemaining] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setRemaining(Math.max(0, new Date(to).getTime() - Date.now()));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [to]);

  if (remaining === null) {
    return (
      <span className={className} suppressHydrationWarning>
        …
      </span>
    );
  }
  if (remaining <= 0) {
    return <span className={className}>{expiredLabel}</span>;
  }
  const totalSeconds = Math.floor(remaining / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    <span className={className} suppressHydrationWarning>
      {hours > 0 ? `${hours}:` : ""}
      {pad(minutes)}:{pad(seconds)}
    </span>
  );
}
