"use client";

import { useState } from "react";
import { Copy, Expand, Link2, QrCode } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

function qrSrc(value: string, size: number) {
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&margin=10&data=${encodeURIComponent(value)}`;
}

export function MemberQrCard({
  value,
  title,
  description,
  label,
}: {
  value: string;
  title: string;
  description: string;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const src = qrSrc(value, 360);
  const bigSrc = qrSrc(value, 720);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      toast.success("Tautan berhasil disalin.");
    } catch {
      toast.error("Gagal menyalin tautan. Anda bisa salin manual.");
    }
  }

  return (
    <div className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 font-display text-base font-bold text-ink">
            <QrCode className="size-4 text-primary" /> {title}
          </p>
          <p className="mt-1 text-sm leading-relaxed text-muted">{description}</p>
        </div>
        {label ? <span className="rounded-full bg-primary-soft px-2.5 py-1 text-[11px] font-semibold text-primary-dark">{label}</span> : null}
      </div>

      <div className="mt-4 flex flex-col items-center gap-4 sm:flex-row sm:items-start">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="group relative shrink-0 rounded-2xl border border-line bg-white p-3 transition hover:border-primary/40 hover:shadow-sm"
          aria-label={`Perbesar ${title}`}
        >
          <img src={src} alt={title} width={180} height={180} className="size-[180px] rounded-lg object-contain" />
          <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-lg bg-ink/80 px-2 py-1 text-[10px] font-semibold text-white opacity-0 transition group-hover:opacity-100">
            <Expand className="size-3" /> Perbesar
          </span>
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Tautan</p>
          <p className="mt-1 break-all rounded-xl bg-background px-3 py-2 text-xs text-ink">{value}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={copy}>
              <Copy className="size-3.5" /> Salin tautan
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
              <Expand className="size-3.5" /> Perbesar QR
            </Button>
            <Button asChild variant="ghost" size="sm">
              <a href={value} target="_blank" rel="noreferrer">
                <Link2 className="size-3.5" /> Buka
              </a>
            </Button>
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-muted">
            Tunjukkan QR ini ke kasir untuk menambah stempel, atau bagikan tautannya kepada teman.
          </p>
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col items-center gap-4">
            <div className="rounded-2xl border border-line bg-white p-4">
              <img src={bigSrc} alt={title} width={320} height={320} className="size-[280px] rounded-lg object-contain sm:size-[320px]" />
            </div>
            <p className="max-w-sm break-all text-center text-xs text-muted">{value}</p>
            <div className="flex flex-wrap justify-center gap-2">
              <Button type="button" variant="outline" onClick={copy}><Copy className="size-4" /> Salin tautan</Button>
              <Button type="button" onClick={() => setOpen(false)}>Tutup</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
