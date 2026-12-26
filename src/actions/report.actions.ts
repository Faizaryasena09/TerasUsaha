"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { toActionResult } from "@/lib/errors";
import { parseWith, requireActionUser } from "@/lib/auth/action-guard";
import { createReport, replyReport, updateReportStatus } from "@/services/report.service";
import type { ActionResult } from "@/types/models";

const createSchema = z.object({
  subject: z.string().trim().min(5, "Subjek minimal 5 karakter.").max(120),
  category: z.enum(["penipuan","pesanan","pembayaran","produk","akun","lainnya"]).default("lainnya"),
  description: z.string().trim().min(10, "Deskripsi minimal 10 karakter.").max(2000),
  orderId: z.string().trim().max(80).optional().nullable(),
});

export async function createReportAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireActionUser(["customer", "mitra", "admin"]);
    const data = parseWith(createSchema, input);
    const report = createReport({ userId: actor.id, userRole: actor.role, userName: actor.name, subject: data.subject, category: data.category, description: data.description, orderId: data.orderId || null });
    revalidatePath("/customer/reports");
    revalidatePath("/mitra/reports");
    revalidatePath("/admin/reports");
    return { ok: true, message: "Laporan berhasil dikirim ke admin.", data: { id: report.id } };
  } catch (error) {
    return toActionResult(error);
  }
}

const replySchema = z.object({ reportId: z.string().min(1), message: z.string().trim().min(1, "Pesan tidak boleh kosong.").max(2000), nextStatus: z.enum(["open","in_review","resolved","rejected"]).optional() });

export async function replyReportAction(input: unknown): Promise<ActionResult> {
  try {
    const actor = await requireActionUser(["customer", "mitra", "admin"]);
    const data = parseWith(replySchema, input);
    replyReport({ reportId: data.reportId, senderId: actor.id, senderRole: actor.role, senderName: actor.name, message: data.message, asAdmin: actor.role === "admin", nextStatus: data.nextStatus });
    revalidatePath("/customer/reports");
    revalidatePath("/mitra/reports");
    revalidatePath("/admin/reports");
    return { ok: true, message: "Balasan terkirim." };
  } catch (error) {
    return toActionResult(error);
  }
}

const statusSchema = z.object({ reportId: z.string().min(1), status: z.enum(["open","in_review","resolved","rejected"]) });

export async function updateReportStatusAction(input: unknown): Promise<ActionResult> {
  try {
    const actor = await requireActionUser(["admin"]);
    const data = parseWith(statusSchema, input);
    updateReportStatus({ reportId: data.reportId, status: data.status });
    revalidatePath("/admin/reports");
    revalidatePath("/customer/reports");
    revalidatePath("/mitra/reports");
    return { ok: true, message: "Status laporan diperbarui." };
  } catch (error) {
    return toActionResult(error);
  }
}
