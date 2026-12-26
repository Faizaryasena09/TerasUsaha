import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { listReportsForAdmin } from "@/services/report.service";
import { ReportCenter } from "@/components/shared/report-center";

export const metadata: Metadata = { title: "Laporan Pengguna" };

export default async function AdminReportsPage() {
  await requireRole(["admin"], "/admin/reports");
  const reports = listReportsForAdmin();
  return (
    <div>
      <div className="mb-5">
        <p className="eyebrow">Dukungan</p>
        <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-ink">Laporan Pengguna</h1>
        <p className="mt-1 text-sm text-muted">Pantau dan tangani laporan dari pelanggan atau mitra.</p>
      </div>
      <ReportCenter reports={reports} mode="admin" />
    </div>
  );
}
