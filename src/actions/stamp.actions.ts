"use server";

import { z } from "zod";
import { toActionResult } from "@/lib/errors";
import { parseWith, requireActionUser } from "@/lib/auth/action-guard";
import {
  addStampForMember,
  getOrCreateStampProgram,
  resetStampCardForAdmin,
  updateStampProgram,
} from "@/services/stamp.service";
import type { ActionResult } from "@/types/models";

export async function addStampAction(input: unknown): Promise<ActionResult<{ rewardEarned: boolean; stamps: number; stampTarget: number; memberName: string; memberCode: string | null }>> {
  try {
    const actor = await requireActionUser(["mitra", "admin"]);
    const data = parseWith(
      z.object({
        identifier: z.string().trim().min(1, "Nama, nomor HP, atau kode member wajib diisi.").max(100),
        delta: z.coerce.number().int().min(-20).max(20).optional().default(1),
        note: z.string().trim().max(200).optional().default(""),
      }),
      input,
    );
    if (data.delta === 0) return { ok: false, error: "Jumlah stempel tidak boleh nol." };

    // Admin boleh menambah lewat panel tapi harus memilih mitra konteks? Untuk simplicity, admin can add only if they also pass mitraId.
    // Tapi di UI kasir (mitra) kita pakai mitraId dari session.
    const { mitraId: explicitMitraId } = (input as { mitraId?: string }) ?? {};
    const mitraId = actor.role === "mitra" ? actor.id : String(explicitMitraId ?? "");
    if (!mitraId) return { ok: false, error: "Pilih toko mitra terlebih dahulu." };

    const result = addStampForMember({
      mitraId,
      actorId: actor.id,
      actorName: actor.name,
      identifier: data.identifier,
      delta: data.delta,
      source: actor.role === "admin" ? "admin" : "manual",
      note: data.note || undefined,
    });

    const actionWord = data.delta > 0 ? "ditambahkan" : "dikurangi";
    return {
      ok: true,
      message: `Stempel ${actionWord} untuk ${result.member.name}.`,
      data: {
        rewardEarned: result.rewardEarned,
        stamps: result.card.stamps,
        stampTarget: result.card.stampTarget,
        memberName: result.member.name,
        memberCode: result.member.memberCode,
      },
    };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function updateStampProgramAction(input: unknown): Promise<ActionResult> {
  try {
    const actor = await requireActionUser(["mitra"]);
    const data = parseWith(
      z.object({
        name: z.string().trim().min(2).max(80),
        stampTarget: z.coerce.number().int().min(2).max(50),
        rewardNote: z.string().trim().max(200).optional().default(""),
        isActive: z.boolean(),
      }),
      input,
    );
    updateStampProgram(actor.id, data);
    return { ok: true, message: "Pengaturan stempel berhasil disimpan." };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function resetStampCardAction(input: unknown): Promise<ActionResult> {
  try {
    const actor = await requireActionUser(["admin"]);
    const data = parseWith(z.object({ cardId: z.string().min(1) }), input);
    resetStampCardForAdmin(actor, data.cardId);
    return { ok: true, message: "Progres stempel berhasil direset." };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function ensureStampProgramAction(): Promise<ActionResult<{ programId: string }>> {
  try {
    const actor = await requireActionUser(["mitra"]);
    const program = getOrCreateStampProgram(actor.id);
    return { ok: true, data: { programId: program.id } };
  } catch (error) {
    return toActionResult(error);
  }
}
