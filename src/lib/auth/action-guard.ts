import { getActionUser } from "@/lib/auth/session";
import { AppError } from "@/lib/errors";
import type { UserRole } from "@/constants/status";
import type { SafeUser } from "@/types/models";
import type { ZodType } from "zod";

/** Wajib login untuk Server Action; peran diperiksa di server (bukan dari state klien). */
export async function requireActionUser(roles?: UserRole[]): Promise<SafeUser> {
  const user = await getActionUser();
  if (!user) throw new AppError("UNAUTHENTICATED", "Silakan masuk terlebih dahulu.", 401);
  if (roles && !roles.includes(user.role)) {
    throw new AppError("FORBIDDEN", "Anda tidak memiliki izin untuk aksi ini.", 403);
  }
  return user;
}

export function parseWith<T>(schema: ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new AppError("VALIDATION_ERROR", issue?.message || "Data yang dikirim tidak valid.");
  }
  return result.data;
}
