import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { listPasswordResetRequests, listUsers } from "@/services/admin.service";
import { UsersManager } from "./users-manager";

export const metadata: Metadata = { title: "Kelola Pengguna" };

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; role?: string }>;
}) {
  const admin = await requireRole(["admin"], "/admin/users");
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const role = sp.role && ["customer", "mitra", "admin"].includes(sp.role) ? sp.role : "";
  const users = listUsers({ q, role }).map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    role: u.role,
    status: u.status,
    balance: u.balance,
    points: u.points,
    storeName: u.storeName,
    createdAt: u.createdAt,
    plan: u.plan ?? "reguler",
  }));
  const resetRequests = listPasswordResetRequests()
    .filter((r) => r.status === "menunggu")
    .map((r) => ({ id: r.id, userId: r.userId, email: r.email, userName: r.userName ?? "-", createdAt: r.createdAt }));

  return <UsersManager users={users} resetRequests={resetRequests} currentUserId={admin.id} initialQuery={q} initialRole={role} />;
}
