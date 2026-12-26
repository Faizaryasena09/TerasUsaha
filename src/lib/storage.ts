import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { AppError } from "@/lib/errors";
import { BUSINESS } from "@/config/business";

export const UPLOAD_FOLDERS = ["products", "stores", "proofs", "avatars", "banners", "qris", "chat"] as const;
export type UploadFolder = (typeof UPLOAD_FOLDERS)[number];

const MIME_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const CHAT_FILE_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
  "text/plain": "txt",
  "text/csv": "csv",
  "application/zip": "zip",
  "application/x-zip-compressed": "zip",
  "application/msword": "doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "application/vnd.ms-excel": "xls",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
  "application/vnd.ms-powerpoint": "ppt",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": "pptx",
};

export function uploadsRoot(): string {
  return path.join(process.cwd(), "data", "uploads");
}

export function isSupabaseStorageConfigured(): boolean {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export function isAllowedFolder(folder: string): folder is UploadFolder {
  return (UPLOAD_FOLDERS as readonly string[]).includes(folder);
}

async function persistUpload(bytes: Buffer, filename: string, folder: UploadFolder, contentType: string): Promise<{ url: string; storage: "supabase" | "local" }> {
  if (isSupabaseStorageConfigured()) {
    const baseUrl = process.env.SUPABASE_URL!.replace(/\/+$/, "");
    const bucket = process.env.SUPABASE_STORAGE_BUCKET || "teras-usaha";
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    const objectPath = `${folder}/${filename}`;
    const res = await fetch(`${baseUrl}/storage/v1/object/${bucket}/${objectPath}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${serviceKey}`,
        apikey: serviceKey,
        "Content-Type": contentType,
        "x-upsert": "true",
        "Cache-Control": "31536000",
      },
      body: new Uint8Array(bytes),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      console.error("[TerasUsaha] Supabase upload gagal:", res.status, detail.slice(0, 300));
      throw new AppError("UPLOAD_FAILED", "Gagal mengunggah file ke penyimpanan. Coba lagi.", 502);
    }
    return { url: `${baseUrl}/storage/v1/object/public/${bucket}/${objectPath}`, storage: "supabase" };
  }

  const dir = path.join(uploadsRoot(), folder);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, filename), bytes);
  return { url: `/api/files/${folder}/${filename}`, storage: "local" };
}

/**
 * Menyimpan file unggahan (gambar yang sudah dikompresi klien).
 * - Bila SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY diisi: unggah ke Supabase Storage.
 * - Selain itu: simpan ke disk lokal `data/uploads/<folder>/` dan sajikan lewat `/api/files/...`.
 */
export async function saveUpload(file: File, folder: UploadFolder): Promise<{ url: string; storage: "supabase" | "local" }> {
  const type = (file.type || "").toLowerCase();
  const ext = MIME_EXT[type];
  if (!ext || !BUSINESS.upload.allowedTypes.includes(type === "image/jpg" ? "image/jpeg" : type)) {
    throw new AppError("INVALID_FILE_TYPE", "Format gambar harus JPG, PNG, atau WebP.");
  }
  if (file.size <= 0) throw new AppError("EMPTY_FILE", "File gambar kosong.");
  if (file.size > BUSINESS.upload.maxRawBytes) {
    throw new AppError("FILE_TOO_LARGE", "Ukuran gambar melebihi batas 8 MB.");
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const filename = `${Date.now()}-${randomUUID().slice(0, 8)}.${ext}`;
  return persistUpload(bytes, filename, folder, type);
}

export async function saveChatUpload(file: File): Promise<{ url: string; storage: "supabase" | "local"; name: string; mime: string; size: number; kind: "image" | "file" }> {
  const type = (file.type || "").toLowerCase();
  const ext = CHAT_FILE_EXT[type];
  if (!ext) {
    throw new AppError("INVALID_FILE_TYPE", "Format file tidak didukung. Gunakan gambar, PDF, dokumen kantor, teks, CSV, atau ZIP.");
  }
  if (file.size <= 0) throw new AppError("EMPTY_FILE", "File kosong.");
  const max = type.startsWith("image/") ? BUSINESS.upload.maxRawBytes : 10 * 1024 * 1024;
  if (file.size > max) {
    throw new AppError("FILE_TOO_LARGE", type.startsWith("image/") ? "Ukuran gambar melebihi batas 8 MB." : "Ukuran file melebihi batas 10 MB.");
  }
  const bytes = Buffer.from(await file.arrayBuffer());
  const safeName = (file.name || `lampiran.${ext}`).replace(/[^\w.\-()\s]/g, "_").slice(0, 120) || `lampiran.${ext}`;
  const filename = `${Date.now()}-${randomUUID().slice(0, 8)}.${ext}`;
  const saved = await persistUpload(bytes, filename, "chat", type || "application/octet-stream");
  return { ...saved, name: safeName, mime: type, size: file.size, kind: type.startsWith("image/") ? "image" : "file" };
}
