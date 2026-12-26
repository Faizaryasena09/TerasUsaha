"use server";

import { z } from "zod";
import { toActionResult } from "@/lib/errors";
import { parseWith, requireActionUser } from "@/lib/auth/action-guard";
import {
  auditStoreUpdate,
  deleteProduct,
  saveProduct,
  toggleStoreClosed,
  updateStore,
  type SaveProductInput,
  type UpdateStoreInput,
} from "@/services/mitra.service";
import {
  purchaseMembership,
  redeemSlot,
  toggleProductHighlight,
} from "@/services/membership.service";
import type { ActionResult, Membership, Product } from "@/types/models";

const productSchema = z.object({
  id: z.string().nullable().optional(),
  name: z.string().trim().min(2, "Nama produk minimal 2 karakter.").max(100),
  categoryId: z.string().min(1, "Pilih kategori produk."),
  description: z.string().trim().max(1000).optional().default(""),
  keywords: z.string().trim().max(300).optional().default(""),
  price: z.coerce.number().int("Harga harus bilangan bulat.").min(0, "Harga tidak boleh negatif.").max(100_000_000),
  stock: z.coerce.number().int("Stok harus bilangan bulat.").min(0, "Stok tidak boleh negatif.").max(100_000),
  status: z.enum(["Tersedia", "Habis", "Nonaktif"]).optional(),
  imageUrl: z.string().trim().max(500).optional().default(""),
});

export async function saveProductAction(input: unknown): Promise<ActionResult<{ product: Product }>> {
  try {
    const actor = await requireActionUser(["mitra"]);
    const data = parseWith(productSchema, input);
    const product = saveProduct(actor.id, data as SaveProductInput);
    return { ok: true, message: data.id ? "Produk berhasil diperbarui." : "Produk baru berhasil ditambahkan.", data: { product } };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function deleteProductAction(input: unknown): Promise<ActionResult> {
  try {
    const actor = await requireActionUser(["mitra"]);
    const data = parseWith(z.object({ productId: z.string().min(1) }), input);
    deleteProduct(actor.id, data.productId);
    return { ok: true, message: "Produk dihapus dari katalog." };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function toggleProductHighlightAction(input: unknown): Promise<ActionResult> {
  try {
    const actor = await requireActionUser(["mitra"]);
    const data = parseWith(z.object({ productId: z.string().min(1), highlight: z.boolean() }), input);
    toggleProductHighlight(actor.id, data.productId, data.highlight);
    return {
      ok: true,
      message: data.highlight
        ? "Produk dipromosikan ke banner utama selama paket Anda aktif."
        : "Promosi produk dinonaktifkan.",
    };
  } catch (error) {
    return toActionResult(error);
  }
}

const storeSchema = z.object({
  storeName: z.string().trim().min(2, "Nama usaha minimal 2 karakter.").max(100),
  storeSlug: z.string().trim().max(60).optional().default(""),
  storeDesc: z.string().trim().max(1000).optional().default(""),
  storePhoto: z.string().trim().max(500).optional().default(""),
  storeCover: z.string().trim().max(500).optional().default(""),
  locationText: z.string().trim().min(5, "Alamat usaha minimal 5 karakter.").max(300),
  lat: z.number().finite().min(-90).max(90).nullable().optional(),
  lon: z.number().finite().min(-180).max(180).nullable().optional(),
  openTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Format jam buka HH:MM."),
  closeTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Format jam tutup HH:MM."),
  phone: z.string().trim().min(8, "Nomor WhatsApp tidak valid.").max(20),
  danaNumber: z.string().trim().max(60).optional().default(""),
  gopayNumber: z.string().trim().max(60).optional().default(""),
  bankAccount: z.string().trim().max(150).optional().default(""),
  qrisUrl: z.string().trim().max(500).optional().default(""),
});

export async function updateStoreAction(input: unknown): Promise<ActionResult> {
  try {
    const actor = await requireActionUser(["mitra"]);
    const data = parseWith(storeSchema, input);
    updateStore(actor.id, data as UpdateStoreInput);
    auditStoreUpdate({ id: actor.id, name: actor.name });
    return { ok: true, message: "Pengaturan toko berhasil disimpan." };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function toggleStoreClosedAction(input: unknown): Promise<ActionResult<{ isClosed: boolean }>> {
  try {
    const actor = await requireActionUser(["mitra"]);
    const data = parseWith(z.object({ closed: z.boolean() }), input);
    const result = toggleStoreClosed(actor.id, data.closed);
    return {
      ok: true,
      message: data.closed
        ? "Toko ditandai TUTUP. Pelanggan belum dapat membuat pesanan baru."
        : "Toko dibuka kembali. Pelanggan sudah dapat memesan.",
      data: result,
    };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function purchaseMembershipAction(input: unknown): Promise<ActionResult<{ membership: Membership; message: string }>> {
  try {
    const actor = await requireActionUser(["mitra"]);
    const data = parseWith(z.object({ plan: z.enum(["plus", "go"]) }), input);
    const result = purchaseMembership(actor.id, data.plan);
    return { ok: true, message: result.message, data: { membership: result.membership, message: result.message } };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function redeemSlotAction(input: unknown): Promise<ActionResult> {
  try {
    const actor = await requireActionUser(["mitra"]);
    const data = parseWith(z.object({ kind: z.enum(["banner", "plusgo"]) }), input);
    const result = redeemSlot(actor.id, data.kind);
    return { ok: true, message: result.message };
  } catch (error) {
    return toActionResult(error);
  }
}
