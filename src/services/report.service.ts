import { randomUUID } from "node:crypto";
import { getDb, nowIso, transaction } from "@/lib/db/connection";
import { AppError } from "@/lib/errors";
import type { UserRole } from "@/constants/status";

export type ReportStatus = "open" | "in_review" | "resolved" | "rejected";
export type ReportCategory = "penipuan" | "pembayaran" | "pesanan" | "produk" | "akun" | "lainnya";

export interface ReportMessage {
  id: string;
  reportId: string;
  senderId: string;
  senderRole: UserRole | "admin";
  senderName: string;
  message: string;
  createdAt: string;
}

export interface ReportView {
  id: string;
  userId: string;
  userRole: string;
  userName: string;
  subject: string;
  category: ReportCategory;
  description: string;
  orderId: string | null;
  status: ReportStatus;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
  messages: ReportMessage[];
}

const CATEGORIES: ReportCategory[] = ["penipuan", "pembayaran", "pesanan", "produk", "akun", "lainnya"];
const STATUSES: ReportStatus[] = ["open", "in_review", "resolved", "rejected"];

function mapReport(row: any): Omit<ReportView, "messages"> {
  return {
    id: row.id,
    userId: row.userId,
    userRole: row.userRole,
    userName: row.userName,
    subject: row.subject,
    category: (CATEGORIES.includes(row.category) ? row.category : "lainnya") as ReportCategory,
    description: row.description,
    orderId: row.orderId ?? null,
    status: (STATUSES.includes(row.status) ? row.status : "open") as ReportStatus,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    resolvedAt: row.resolvedAt ?? null,
  };
}

function mapMessage(row: any): ReportMessage {
  return {
    id: row.id,
    reportId: row.reportId,
    senderId: row.senderId,
    senderRole: row.senderRole,
    senderName: row.senderName,
    message: row.message,
    createdAt: row.createdAt,
  };
}

export function listReportsForUser(userId: string): ReportView[] {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM reports WHERE userId = ? ORDER BY updatedAt DESC, createdAt DESC").all(userId) as any[];
  return rows.map((r) => ({ ...mapReport(r), messages: listReportMessages(r.id) }));
}

export function listReportsForAdmin(status?: string): ReportView[] {
  const db = getDb();
  const rows = (status && STATUSES.includes(status as ReportStatus))
    ? db.prepare("SELECT * FROM reports WHERE status = ? ORDER BY updatedAt DESC, createdAt DESC").all(status) as any[]
    : db.prepare("SELECT * FROM reports ORDER BY updatedAt DESC, createdAt DESC").all() as any[];
  return rows.map((r) => ({ ...mapReport(r), messages: listReportMessages(r.id) }));
}

export function getReportById(id: string): ReportView | null {
  const row = getDb().prepare("SELECT * FROM reports WHERE id = ?").get(id) as any;
  if (!row) return null;
  return { ...mapReport(row), messages: listReportMessages(id) };
}

function listReportMessages(reportId: string): ReportMessage[] {
  const rows = getDb().prepare("SELECT * FROM report_messages WHERE reportId = ? ORDER BY createdAt ASC, rowid ASC").all(reportId) as any[];
  return rows.map(mapMessage);
}

export function createReport(input: { userId: string; userRole: string; userName: string; subject: string; category: string; description: string; orderId?: string | null }): ReportView {
  const subject = String(input.subject || "").trim();
  const description = String(input.description || "").trim();
  const category = CATEGORIES.includes(input.category as ReportCategory) ? (input.category as ReportCategory) : "lainnya";
  const orderId = String(input.orderId || "").trim() || null;
  if (subject.length < 5) throw new AppError("VALIDATION_ERROR", "Subjek laporan minimal 5 karakter.", 400);
  if (subject.length > 120) throw new AppError("VALIDATION_ERROR", "Subjek laporan terlalu panjang.", 400);
  if (description.length < 10) throw new AppError("VALIDATION_ERROR", "Jelaskan masalah minimal 10 karakter agar admin bisa menindaklanjuti.", 400);
  if (description.length > 2000) throw new AppError("VALIDATION_ERROR", "Penjelasan laporan terlalu panjang (maksimal 2000 karakter).", 400);

  return transaction((db) => {
    const now = nowIso();
    const id = `rpt_${randomUUID()}`;
    db.prepare(
      "INSERT INTO reports (id, userId, userRole, userName, subject, category, description, orderId, status, createdAt, updatedAt, resolvedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, ?, NULL)",
    ).run(id, input.userId, input.userRole, input.userName, subject, category, description, orderId, now, now);
    // initial message from reporter
    db.prepare(
      "INSERT INTO report_messages (id, reportId, senderId, senderRole, senderName, message, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ).run(`rmsg_${randomUUID()}`, id, input.userId, input.userRole, input.userName, description, now);
    return getReportById(id)!;
  });
}

export function replyReport(input: { reportId: string; senderId: string; senderRole: UserRole | "admin"; senderName: string; message: string; asAdmin?: boolean; nextStatus?: ReportStatus }): ReportView {
  const message = String(input.message || "").trim();
  if (!message) throw new AppError("VALIDATION_ERROR", "Balasan tidak boleh kosong.", 400);
  if (message.length > 2000) throw new AppError("VALIDATION_ERROR", "Balasan terlalu panjang (maksimal 2000 karakter).", 400);

  return transaction((db) => {
    const report = db.prepare("SELECT * FROM reports WHERE id = ?").get(input.reportId) as any;
    if (!report) throw new AppError("NOT_FOUND", "Laporan tidak ditemukan.", 404);
    if (!input.asAdmin && report.userId !== input.senderId) {
      throw new AppError("FORBIDDEN", "Anda tidak memiliki akses ke laporan ini.", 403);
    }
    const now = nowIso();
    db.prepare(
      "INSERT INTO report_messages (id, reportId, senderId, senderRole, senderName, message, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ).run(`rmsg_${randomUUID()}`, input.reportId, input.senderId, input.senderRole, input.senderName, message, now);

    let status: ReportStatus = report.status;
    if (input.asAdmin && input.nextStatus && STATUSES.includes(input.nextStatus)) {
      status = input.nextStatus;
    } else if (input.asAdmin && report.status === "open") {
      status = "in_review";
    }
    const resolvedAt = status === "resolved" || status === "rejected" ? (report.resolvedAt || now) : null;
    db.prepare("UPDATE reports SET status = ?, updatedAt = ?, resolvedAt = ? WHERE id = ?").run(status, now, resolvedAt, input.reportId);
    return getReportById(input.reportId)!;
  });
}

export function updateReportStatus(input: { reportId: string; status: ReportStatus }): ReportView {
  if (!STATUSES.includes(input.status)) throw new AppError("VALIDATION_ERROR", "Status laporan tidak valid.", 400);
  return transaction((db) => {
    const report = db.prepare("SELECT * FROM reports WHERE id = ?").get(input.reportId) as any;
    if (!report) throw new AppError("NOT_FOUND", "Laporan tidak ditemukan.", 404);
    const now = nowIso();
    const resolvedAt = input.status === "resolved" || input.status === "rejected" ? (report.resolvedAt || now) : null;
    db.prepare("UPDATE reports SET status = ?, updatedAt = ?, resolvedAt = ? WHERE id = ?").run(input.status, now, resolvedAt, input.reportId);
    return getReportById(input.reportId)!;
  });
}

export const REPORT_CATEGORIES: { value: ReportCategory; label: string }[] = [
  { value: "penipuan", label: "Penipuan" },
  { value: "pembayaran", label: "Pembayaran" },
  { value: "pesanan", label: "Pesanan" },
  { value: "produk", label: "Produk" },
  { value: "akun", label: "Akun" },
  { value: "lainnya", label: "Lainnya" },
];

export const REPORT_STATUSES: { value: ReportStatus; label: string }[] = [
  { value: "open", label: "Baru" },
  { value: "in_review", label: "Ditinjau" },
  { value: "resolved", label: "Selesai" },
  { value: "rejected", label: "Ditolak" },
];
