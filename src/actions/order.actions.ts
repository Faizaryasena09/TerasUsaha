"use server";

import { z } from "zod";
import { toActionResult } from "@/lib/errors";
import { parseWith, requireActionUser } from "@/lib/auth/action-guard";
import { checkout, type CheckoutResult } from "@/services/checkout.service";
import { transitionOrder, uploadOrderProof } from "@/services/order.service";
import type { ActionResult } from "@/types/models";

const checkoutSchema = z.object({
  items: z
    .array(z.object({ productId: z.string().min(1), qty: z.number().int().min(1).max(99) }))
    .min(1, "Keranjang masih kosong."),
  redeemBlocks: z.number().int().min(0).optional(),
  paymentMethod: z.enum(["saldo", "transfer"]),
  proofUrl: z.string().max(500).optional().nullable(),
  note: z.string().max(300).optional().nullable(),
});

export async function checkoutAction(input: unknown): Promise<ActionResult<CheckoutResult>> {
  try {
    const user = await requireActionUser(["customer", "mitra"]);
    const data = parseWith(checkoutSchema, input);
    const result = checkout(user.id, data);
    return {
      ok: true,
      message:
        result.orders.length > 1
          ? `${result.orders.length} pesanan berhasil dibuat.`
          : `Pesanan ${result.orders[0]?.orderNumber ?? ""} berhasil dibuat.`,
      data: result,
    };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function transitionOrderAction(input: unknown): Promise<ActionResult<{ message: string }>> {
  try {
    const user = await requireActionUser();
    const data = parseWith(
      z.object({
        orderId: z.string().min(1),
        toStatus: z.enum(["diproses", "siap", "selesai", "dibatalkan", "ditolak"]),
        note: z.string().max(300).optional().nullable(),
      }),
      input,
    );
    // Peran diambil dari sesi server; validasi kepemilikan & matriks transisi ada di service.
    const result = transitionOrder({ id: user.id, name: user.name, role: user.role }, data.orderId, data.toStatus, data.note);
    return { ok: true, message: result.message };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function uploadOrderProofAction(input: unknown): Promise<ActionResult> {
  try {
    const user = await requireActionUser();
    const data = parseWith(z.object({ orderId: z.string().min(1), proofUrl: z.string().min(1).max(500) }), input);
    const result = uploadOrderProof(user.id, data.orderId, data.proofUrl);
    return { ok: true, message: result.message };
  } catch (error) {
    return toActionResult(error);
  }
}
