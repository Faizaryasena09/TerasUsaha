import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { listReportsForUser } from "@/services/report.service";
import { ReportCenter } from "@/components/shared/report-center";

export const metadata: Metadata = { title: "Laporan Saya" };

export default async function CustomerReportsPage() {
  const user = await requireRole(["customer"], "/customer/reports");
  const reports = listReportsForUser(user.id);
  return (
    <div>
      <div className="mb-5">
        <p className="eyebrow">Bantuan</p>
        <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-ink">Laporan & Bantuan</h1>
        <p className="mt-1 text-sm text-muted">Laporkan masalah ke admin TerasUsaha. Admin bisa membalas langsung di sini.</p>
      </div>
      <ReportCenter reports={reports} mode="user" />
    </div>
  );
}
