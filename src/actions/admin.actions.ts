"use server";

import { z } from "zod";
import { toActionResult } from "@/lib/errors";
import { parseWith, requireActionUser } from "@/lib/auth/action-guard";
import { adminSetPassword, resolvePasswordReset } from "@/services/auth.service";
import {
  adjustBalance,
  adjustPoints,
  deleteBanner,
  deleteCategory,
  deleteUser,
  moderateProduct,
  saveBanner,
  saveCategory,
  setUserStatus,
  type SaveBannerInput,
  type SaveCategoryInput,
} from "@/services/admin.service";
import { adminRemoveHighlight } from "@/services/membership.service";
import { runMaintenance } from "@/services/maintenance.service";
import type { ActionResult } from "@/types/models";

export async function adjustBalanceAction(input: unknown): Promise<ActionResult> {
  try {
    const actor = await requireActionUser(["admin"]);
    const data = parseWith(
      z.object({
        userId: z.string().min(1),
        amount: z.coerce.number().int("Nominal harus bilangan bulat.").refine((v) => v !== 0, "Nominal tidak boleh nol."),
        note: z.string().trim().min(3, "Tuliskan alasan penyesuaian.").max(300),
      }),
      input,
    );
    const result = adjustBalance({ id: actor.id, name: actor.name }, data.userId, data.amount, data.note);
    return { ok: true, message: `Saldo diperbarui. Saldo baru: Rp${result.balanceAfter.toLocaleString("id-ID")}.` };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function adjustPointsAction(input: unknown): Promise<ActionResult> {
  try {
    const actor = await requireActionUser(["admin"]);
    const data = parseWith(
      z.object({
        userId: z.string().min(1),
        amount: z.coerce.number().int("Jumlah poin harus bilangan bulat.").refine((v) => v !== 0, "Jumlah poin tidak boleh nol."),
        note: z.string().trim().min(3, "Tuliskan alasan penyesuaian.").max(300),
      }),
      input,
    );
    const result = adjustPoints({ id: actor.id, name: actor.name }, data.userId, data.amount, data.note);
    return { ok: true, message: `Poin diperbarui. Poin baru: ${result.pointsAfter}.` };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function setUserStatusAction(input: unknown): Promise<ActionResult> {
  try {
    const actor = await requireActionUser(["admin"]);
    const data = parseWith(z.object({ userId: z.string().min(1), status: z.enum(["active", "suspended"]) }), input);
    setUserStatus({ id: actor.id, name: actor.name }, data.userId, data.status);
    return { ok: true, message: data.status === "suspended" ? "Akun ditangguhkan dan sesi login diakhiri." : "Akun diaktifkan kembali." };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function deleteUserAction(input: unknown): Promise<ActionResult> {
  try {
    const actor = await requireActionUser(["admin"]);
    const data = parseWith(z.object({ userId: z.string().min(1) }), input);
    deleteUser({ id: actor.id, name: actor.name }, data.userId);
    return { ok: true, message: "Akun dihapus & dianonimkan. Riwayat transaksi tetap tersimpan." };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function adminSetPasswordAction(input: unknown): Promise<ActionResult> {
  try {
    const actor = await requireActionUser(["admin"]);
    const data = parseWith(
      z.object({
        userId: z.string().min(1),
        newPassword: z.string().min(8, "Password minimal 8 karakter.").max(200),
      }),
      input,
    );
    adminSetPassword({ id: actor.id, name: actor.name }, data.userId, data.newPassword);
    return { ok: true, message: "Password pengguna berhasil direset. Semua sesi pengguna tersebut telah diakhiri." };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function resolvePasswordResetAction(input: unknown): Promise<ActionResult> {
  try {
    const actor = await requireActionUser(["admin"]);
    const data = parseWith(
      z.object({
        requestId: z.string().min(1),
        newPassword: z.string().min(8, "Password minimal 8 karakter.").max(200),
      }),
      input,
    );
    resolvePasswordReset({ id: actor.id, name: actor.name }, data.requestId, data.newPassword);
    return { ok: true, message: "Permintaan reset selesai. Sampaikan password baru kepada pengguna melalui saluran aman." };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function moderateProductAction(input: unknown): Promise<ActionResult> {
  try {
    const actor = await requireActionUser(["admin"]);
    const data = parseWith(
      z.object({
        productId: z.string().min(1),
        action: z.enum(["highlight", "unhighlight", "deactivate", "activate", "remove"]),
      }),
      input,
    );
    moderateProduct({ id: actor.id, name: actor.name }, data.productId, data.action);
    return { ok: true, message: "Tindakan moderasi produk berhasil disimpan." };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function adminRemoveHighlightAction(input: unknown): Promise<ActionResult> {
  try {
    const actor = await requireActionUser(["admin"]);
    const data = parseWith(z.object({ productId: z.string().min(1) }), input);
    adminRemoveHighlight({ id: actor.id, name: actor.name }, data.productId);
    return { ok: true, message: "Promosi produk dicabut." };
  } catch (error) {
    return toActionResult(error);
  }
}

const categorySchema = z.object({
  id: z.string().nullable().optional(),
  name: z.string().trim().min(2, "Nama kategori minimal 2 karakter.").max(60),
  slug: z.string().trim().max(60).optional().default(""),
  description: z.string().trim().max(300).optional().default(""),
  icon: z.string().trim().max(40).optional().default("UtensilsCrossed"),
  sortOrder: z.coerce.number().int().min(0).max(999).optional().default(0),
  isActive: z.boolean(),
});

export async function saveCategoryAction(input: unknown): Promise<ActionResult> {
  try {
    const actor = await requireActionUser(["admin"]);
    const data = parseWith(categorySchema, input);
    saveCategory({ id: actor.id, name: actor.name }, data as SaveCategoryInput);
    return { ok: true, message: data.id ? "Kategori diperbarui." : "Kategori baru dibuat." };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function deleteCategoryAction(input: unknown): Promise<ActionResult> {
  try {
    const actor = await requireActionUser(["admin"]);
    const data = parseWith(z.object({ categoryId: z.string().min(1) }), input);
    deleteCategory({ id: actor.id, name: actor.name }, data.categoryId);
    return { ok: true, message: "Kategori dihapus." };
  } catch (error) {
    return toActionResult(error);
  }
}

const bannerSchema = z.object({
  id: z.string().nullable().optional(),
  title: z.string().trim().min(2, "Judul banner minimal 2 karakter.").max(100),
  subtitle: z.string().trim().max(200).optional().default(""),
  imageUrl: z.string().trim().min(1, "Unggah gambar banner terlebih dahulu.").max(500),
  linkUrl: z.string().trim().max(500).optional().default("/explore"),
  slot: z.coerce.number().int().min(1).max(20).optional().default(1),
  isActive: z.boolean(),
  startsAt: z.string().nullable().optional(),
  endsAt: z.string().nullable().optional(),
});

export async function saveBannerAction(input: unknown): Promise<ActionResult> {
  try {
    const actor = await requireActionUser(["admin"]);
    const data = parseWith(bannerSchema, input);
    saveBanner({ id: actor.id, name: actor.name }, data as SaveBannerInput);
    return { ok: true, message: data.id ? "Banner diperbarui." : "Banner baru dibuat." };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function deleteBannerAction(input: unknown): Promise<ActionResult> {
  try {
    const actor = await requireActionUser(["admin"]);
    const data = parseWith(z.object({ bannerId: z.string().min(1) }), input);
    deleteBanner({ id: actor.id, name: actor.name }, data.bannerId);
    return { ok: true, message: "Banner dihapus." };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function runMaintenanceAction(): Promise<ActionResult> {
  try {
    await requireActionUser(["admin"]);
    runMaintenance(true);
    return { ok: true, message: "Maintenance dijalankan: pesanan/top-up kedaluwarsa & langganan diproses." };
  } catch (error) {
    return toActionResult(error);
  }
}
