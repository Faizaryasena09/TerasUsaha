import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { getAuditLogs, getSystemStatus } from "@/services/admin.service";
import { SettingsAdminClient } from "./settings-client";

export const metadata: Metadata = { title: "Pengaturan & Integrasi" };

export default async function AdminSettingsPage() {
  await requireRole(["admin"], "/admin/settings");
  const status = getSystemStatus();
  const logs = getAuditLogs(100).map((l) => ({
    id: l.id,
    actorName: l.actorName,
    action: l.action,
    targetType: l.targetType,
    targetId: l.targetId,
    detail: l.detail,
    createdAt: l.createdAt,
  }));

  return (
    <SettingsAdminClient
      status={{
        appName: status.appName,
        nodeVersion: status.nodeVersion,
        maintenance: status.maintenance,
        counts: status.counts,
        integrations: status.integrations,
      }}
      logs={logs}
    />
  );
}
