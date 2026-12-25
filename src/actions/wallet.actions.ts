"use server";

import { z } from "zod";
import { toActionResult } from "@/lib/errors";
import { parseWith, requireActionUser } from "@/lib/auth/action-guard";
import {
  approveTopup,
  attachTopupProof,
  createTopup,
  rejectTopup,
} from "@/services/wallet.service";
import type { ActionResult, Topup } from "@/types/models";

export async function createTopupAction(input: unknown): Promise<ActionResult<{ topup: Topup }>> {
  try {
    const user = await requireActionUser();
    const data = parseWith(
      z.object({
        amount: z.number().int().min(10000, "Minimal top up Rp10.000.").max(10_000_000, "Maksimal top up Rp10.000.000."),
        note: z.string().max(200).optional().nullable(),
      }),
      input,
    );
    const topup = createTopup(user.id, data.amount, data.note);
    return { ok: true, message: "Tagihan top up dibuat. Silakan transfer lalu unggah bukti pembayaran.", data: { topup } };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function attachTopupProofAction(input: unknown): Promise<ActionResult> {
  try {
    const user = await requireActionUser();
    const data = parseWith(z.object({ topupId: z.string().min(1), proofUrl: z.string().min(1).max(500) }), input);
    attachTopupProof(user.id, data.topupId, data.proofUrl);
    return { ok: true, message: "Bukti top up terkirim. Admin akan memverifikasi dalam waktu singkat." };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function approveTopupAction(input: unknown): Promise<ActionResult> {
  try {
    const actor = await requireActionUser(["admin"]);
    const data = parseWith(
      z.object({ topupId: z.string().min(1), adminNote: z.string().max(300).optional().nullable() }),
      input,
    );
    const topup = approveTopup({ id: actor.id, name: actor.name }, data.topupId, data.adminNote);
    return { ok: true, message: `Top up Rp${topup.amount.toLocaleString("id-ID")} disetujui dan saldo pengguna bertambah.` };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function rejectTopupAction(input: unknown): Promise<ActionResult> {
  try {
    const actor = await requireActionUser(["admin"]);
    const data = parseWith(
      z.object({ topupId: z.string().min(1), reason: z.string().trim().min(3, "Tuliskan alasan penolakan.").max(300) }),
      input,
    );
    rejectTopup({ id: actor.id, name: actor.name }, data.topupId, data.reason);
    return { ok: true, message: "Top up ditolak. Saldo tidak ditambahkan." };
  } catch (error) {
    return toActionResult(error);
  }
}
