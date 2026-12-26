"use server";

import { z } from "zod";
import { AppError, toActionResult } from "@/lib/errors";
import { parseWith, requireActionUser } from "@/lib/auth/action-guard";
import { destroySession, establishSession, getActionUser } from "@/lib/auth/session";
import {
  authenticateWithPassword,
  changePassword,
  completeOnboarding,
  registerCustomer,
  registerMitra,
  requestPasswordReset,
  updateProfile,
} from "@/services/auth.service";
import type { ActionResult, SafeUser } from "@/types/models";

const passwordSchema = z.string().min(8, "Password minimal 8 karakter.").max(200);

const loginSchema = z.object({
  email: z.string().trim().email("Format email tidak valid."),
  password: z.string().min(1, "Password wajib diisi."),
  next: z.string().optional().nullable(),
});

export async function loginAction(input: unknown): Promise<ActionResult<{ user: SafeUser; redirectTo: string }>> {
  try {
    const data = parseWith(loginSchema, input);
    const user = authenticateWithPassword(data.email, data.password);
    await establishSession(user.id);
    let redirectTo = "/";
    const next = data.next?.trim();
    if (next && next.startsWith("/") && !next.startsWith("//")) redirectTo = next;
    else if (user.role === "admin") redirectTo = "/admin";
    else if (user.role === "mitra") redirectTo = "/mitra";
    else if (next == null || next === "/") redirectTo = "/";
    return { ok: true, message: `Selamat datang kembali, ${user.name.split(" ")[0]}!`, data: { user, redirectTo } };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function logoutAction(): Promise<ActionResult> {
  try {
    await destroySession();
    return { ok: true, message: "Anda telah keluar." };
  } catch (error) {
    return toActionResult(error);
  }
}

const registerCustomerSchema = z.object({
  name: z.string().trim().min(2, "Nama lengkap minimal 2 karakter.").max(80),
  email: z.string().trim().email("Format email tidak valid."),
  password: passwordSchema,
  phone: z.string().trim().min(8, "Nomor WhatsApp tidak valid.").max(20),
  address: z.string().trim().min(5, "Alamat pengiriman minimal 5 karakter.").max(300),
  next: z.string().optional().nullable(),
});

export async function registerCustomerAction(input: unknown): Promise<ActionResult<{ user: SafeUser; redirectTo: string }>> {
  try {
    const data = parseWith(registerCustomerSchema, input);
    const user = registerCustomer(data);
    await establishSession(user.id);
    const next = data.next?.trim();
    const redirectTo = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
    return { ok: true, message: "Akun berhasil dibuat. Selamat bergabung di TerasUsaha!", data: { user, redirectTo } };
  } catch (error) {
    return toActionResult(error);
  }
}

const registerMitraSchema = z.object({
  name: z.string().trim().min(2, "Nama pemilik minimal 2 karakter.").max(80),
  storeName: z.string().trim().min(2, "Nama usaha minimal 2 karakter.").max(100),
  email: z.string().trim().email("Format email tidak valid."),
  password: passwordSchema,
  phone: z.string().trim().min(8, "Nomor WhatsApp tidak valid.").max(20),
  locationText: z.string().trim().min(5, "Alamat usaha minimal 5 karakter.").max(300),
  lat: z.number().finite().min(-90).max(90).nullable().optional(),
  lon: z.number().finite().min(-180).max(180).nullable().optional(),
  next: z.string().optional().nullable(),
});

export async function registerMitraAction(input: unknown): Promise<ActionResult<{ user: SafeUser; redirectTo: string }>> {
  try {
    const data = parseWith(registerMitraSchema, input);
    const user = registerMitra(data);
    await establishSession(user.id);
    const next = data.next?.trim();
    const redirectTo = next && next.startsWith("/") && !next.startsWith("//") ? next : "/mitra/store";
    return {
      ok: true,
      message: "Akun mitra berhasil dibuat. Lengkapi toko Anda untuk mulai berjualan.",
      data: { user, redirectTo },
    };
  } catch (error) {
    return toActionResult(error);
  }
}

const onboardingSchema = z.object({
  name: z.string().trim().min(2, "Nama lengkap minimal 2 karakter.").max(80),
  phone: z.string().trim().min(8, "Nomor WhatsApp tidak valid.").max(20),
  address: z.string().trim().min(5, "Alamat minimal 5 karakter.").max(300),
  becomeMitra: z.boolean().optional(),
  storeName: z.string().trim().max(100).optional(),
  storeDesc: z.string().trim().max(500).optional(),
  locationText: z.string().trim().max(300).optional(),
  lat: z.number().finite().min(-90).max(90).nullable().optional(),
  lon: z.number().finite().min(-180).max(180).nullable().optional(),
});

export async function onboardingAction(input: unknown): Promise<ActionResult<{ user: SafeUser; redirectTo: string }>> {
  try {
    const user = await requireActionUser();
    const data = parseWith(onboardingSchema, input);
    const updated = completeOnboarding(user.id, data);
    return {
      ok: true,
      message: data.becomeMitra ? "Profil lengkap! Akun Anda kini terdaftar sebagai mitra." : "Profil berhasil dilengkapi.",
      data: { user: updated, redirectTo: updated.role === "mitra" ? "/mitra" : "/" },
    };
  } catch (error) {
    return toActionResult(error);
  }
}

const profileSchema = z.object({
  name: z.string().trim().min(2, "Nama lengkap minimal 2 karakter.").max(80),
  phone: z.string().trim().min(8, "Nomor WhatsApp tidak valid.").max(20),
  address: z.string().trim().max(300),
});

export async function updateProfileAction(input: unknown): Promise<ActionResult<{ user: SafeUser }>> {
  try {
    const user = await requireActionUser();
    const data = parseWith(profileSchema, input);
    const updated = updateProfile(user.id, data);
    return { ok: true, message: "Profil berhasil diperbarui.", data: { user: updated } };
  } catch (error) {
    return toActionResult(error);
  }
}

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Password saat ini wajib diisi."),
  newPassword: passwordSchema,
});

export async function changePasswordAction(input: unknown): Promise<ActionResult> {
  try {
    const user = await requireActionUser();
    const data = parseWith(changePasswordSchema, input);
    changePassword(user.id, data.currentPassword, data.newPassword);
    return { ok: true, message: "Password berhasil diubah." };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function forgotPasswordAction(input: unknown): Promise<ActionResult> {
  try {
    const data = parseWith(z.object({ email: z.string().trim().email("Format email tidak valid.") }), input);
    if (!data.email) throw new AppError("INVALID_EMAIL", "Email wajib diisi.");
    requestPasswordReset(data.email);
    return {
      ok: true,
      message:
        "Permintaan reset password telah dicatat. Karena layanan email belum dikonfigurasi, admin TerasUsaha akan memprosesnya secara manual.",
    };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function getSessionUserAction(): Promise<SafeUser | null> {
  return getActionUser();
}
