export type ReportStatus = "open" | "in_review" | "resolved" | "rejected";
export type ReportCategory = "penipuan" | "pembayaran" | "pesanan" | "produk" | "akun" | "lainnya";

export interface ReportMessage {
  id: string;
  reportId: string;
  senderId: string;
  senderRole: "customer" | "mitra" | "admin";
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
