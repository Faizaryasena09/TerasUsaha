import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { listReportsForUser } from "@/services/report.service";
import { ReportCenter } from "@/components/shared/report-center";

export const metadata: Metadata = { title: "Laporan Mitra" };

export default async function MitraReportsPage() {
  const user = await requireRole(["mitra"], "/mitra/reports");
  const reports = listReportsForUser(user.id);
  return (
    <div>
      <div className="mb-5">
        <p className="eyebrow">Bantuan</p>
        <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-ink">Laporan & Bantuan</h1>
        <p className="mt-1 text-sm text-muted">Laporkan kendala ke admin TerasUsaha. Balasan admin akan muncul di halaman ini.</p>
      </div>
      <ReportCenter reports={reports} mode="user" />
    </div>
  );
}
