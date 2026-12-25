"use client";

import { useRef, useState } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { BUSINESS } from "@/config/business";
import { cn } from "@/lib/utils";

const MAX_DIMENSION = 1280;
const TARGET_QUALITY = 0.82;

/** Kompresi gambar di browser via canvas sebelum diunggah (menghemat kuota & mempercepat upload). */
async function compressImage(file: File): Promise<File> {
  if (!BUSINESS.upload.allowedTypes.includes(file.type)) {
    throw new Error("Format gambar harus JPG, PNG, atau WebP.");
  }
  if (file.size > BUSINESS.upload.maxRawBytes) {
    throw new Error("Ukuran gambar mentah maksimal 8 MB.");
  }
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("Gambar tidak dapat dibaca. Coba file lain.");
  });
  const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Browser tidak mendukung kompresi gambar.");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close?.();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", TARGET_QUALITY));
  if (!blob) throw new Error("Gagal mengompresi gambar.");
  return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
}

export function ImageUpload({
  value,
  onChange,
  folder,
  label = "Unggah gambar",
  hint = "JPG, PNG, atau WebP. Gambar dikompresi otomatis di browser (maks. 1280px).",
  className,
  aspect = "aspect-[4/3]",
}: {
  value: string;
  onChange: (url: string) => void;
  folder: "products" | "stores" | "proofs" | "avatars" | "banners" | "qris";
  label?: string;
  hint?: string;
  className?: string;
  aspect?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState<string>("");

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    try {
      const compressed = await compressImage(file);
      const form = new FormData();
      form.append("file", compressed);
      form.append("folder", folder);
      const res = await fetch("/api/upload", { method: "POST", body: form });
      const json = (await res.json()) as { ok: boolean; url?: string; error?: string };
      if (!json.ok || !json.url) throw new Error(json.error || "Gagal mengunggah gambar.");
      onChange(json.url);
      toast.success("Gambar berhasil diunggah.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal mengunggah gambar.");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  const shown = preview || value;

  return (
    <div className={className}>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => void handleFile(e.target.files?.[0])}
      />
      {shown ? (
        <div className={cn("relative overflow-hidden rounded-2xl border border-line bg-background", aspect)}>
          <img src={shown} alt="Pratinjau gambar" className="size-full object-cover" />
          <div className="absolute right-2 top-2 flex gap-1.5">
            <Button type="button" size="sm" variant="outline" onClick={() => inputRef.current?.click()} disabled={uploading}>
              {uploading ? <Loader2 className="size-3.5 animate-spin" /> : <ImagePlus className="size-3.5" />} Ganti
            </Button>
            <Button
              type="button"
              size="icon-sm"
              variant="outline"
              aria-label="Hapus gambar"
              onClick={() => {
                onChange("");
                setPreview("");
              }}
            >
              <X className="size-4" />
            </Button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className={cn(
            "flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line bg-background p-5 text-center transition hover:border-primary/40 hover:bg-primary-soft disabled:opacity-60",
            aspect,
          )}
        >
          {uploading ? <Loader2 className="size-7 animate-spin text-primary" /> : <span className="grid size-11 place-items-center rounded-xl bg-primary-light text-primary"><ImagePlus className="size-5" /></span>}
          <span className="text-sm font-semibold text-ink">{uploading ? "Mengompres & mengunggah…" : label}</span>
          <span className="max-w-xs text-xs text-muted">{hint}</span>
        </button>
      )}
      {shown ? <p className="mt-1.5 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}
