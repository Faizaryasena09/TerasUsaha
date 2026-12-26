import { requireRole } from "@/lib/auth/session";
import { DashboardShell, type DashNavItem } from "@/components/dashboard/dashboard-shell";

const NAV: DashNavItem[] = [
  { label: "Ringkasan", href: "/admin", icon: "dashboard", match: "/admin" },
  { label: "Pengguna", href: "/admin/users", icon: "users" },
  { label: "Stempel Member", href: "/admin/stamps", icon: "stamps" },
  { label: "Mitra", href: "/admin/mitra", icon: "store" },
  { label: "Produk", href: "/admin/products", icon: "products" },
  { label: "Pesanan", href: "/admin/orders", icon: "orders" },
  { label: "Chat", href: "/chat", icon: "chat" },
  { label: "Laporan", href: "/admin/reports", icon: "reports" },
  { label: "Transaksi", href: "/admin/transactions", icon: "transactions" },
  { label: "Promosi", href: "/admin/promotions", icon: "promotions" },
  { label: "Kategori", href: "/admin/categories", icon: "categories" },
  { label: "Pengaturan", href: "/admin/settings", icon: "settings" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole(["admin"], "/admin");
  return (
    <DashboardShell brandLabel="Dashboard Admin" items={NAV} user={{ name: user.name, email: user.email }} accent="amber">
      {children}
    </DashboardShell>
  );
}
