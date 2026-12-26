import type { NextRequest } from "next/server";

/** Apakah kredensial Google OAuth sudah diisi di environment server. */
export function isGoogleConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim());
}

/**
 * Origin publik aplikasi (tanpa garis miring di akhir).
 * Utamakan NEXT_PUBLIC_APP_URL; bila kosong, pakai header proxy (x-forwarded-*)
 * lalu origin request  -  sehingga mengikuti URL yang dibuka di browser.
 */
export function googleOrigin(request: NextRequest): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, "");
  if (configured) return configured;
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  if (forwardedHost) return `${forwardedProto || "https"}://${forwardedHost}`;
  return request.nextUrl.origin;
}

/**
 * redirect_uri yang dikirim ke Google. Nilainya HARUS sama persis dengan salah
 * satu "Authorized redirect URI" di Google Cloud Console.
 *
 * - Default: `${origin}/api/auth/google/callback` (callback ditangani route handler).
 * - Bila `GOOGLE_REDIRECT_URI` diisi, nilai itu yang dipakai. Contoh: console
 *   hanya mendaftarkan origin `https://domain-anda` (tanpa path), maka isi
 *   `GOOGLE_REDIRECT_URI=https://domain-anda`; Google akan kembali ke halaman
 *   utama dengan `?code=...&state=...` dan halaman utama meneruskannya ke
 *   `/api/auth/google/callback` (lihat `src/app/page.tsx`).
 */
export function googleRedirectUri(request: NextRequest): string {
  const configured = process.env.GOOGLE_REDIRECT_URI?.trim();
  if (configured) return configured;
  return `${googleOrigin(request)}/api/auth/google/callback`;
}

/** Path internal yang memproses kode OAuth dari Google. */
export const GOOGLE_CALLBACK_PATH = "/api/auth/google/callback";

/** URL internal callback (dipakai untuk meneruskan code/state dari redirect URI kustom). */
export function googleInternalCallbackUrl(code: string, state: string): string {
  const params = new URLSearchParams({ code, state });
  return `${GOOGLE_CALLBACK_PATH}?${params.toString()}`;
}
