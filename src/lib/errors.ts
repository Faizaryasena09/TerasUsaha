import type { ActionResult } from "@/types/models";

/** Error terkontrol dengan kode mesin + pesan ramah pengguna (bahasa Indonesia). */
export class AppError extends Error {
  code: string;
  status: number;
  constructor(code: string, message: string, status = 400) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = status;
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}

export function toActionResult<T = undefined>(error: unknown): ActionResult<T> {
  if (isAppError(error)) {
    return { ok: false, error: error.message, code: error.code };
  }
  console.error("[TerasUsaha] Unexpected error:", error);
  return {
    ok: false,
    error: "Terjadi kesalahan tak terduga. Silakan coba lagi beberapa saat.",
    code: "INTERNAL_ERROR",
  };
}
