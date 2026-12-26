import { requireRole } from "@/lib/auth/session";
import { DashboardShell, type DashNavItem } from "@/components/dashboard/dashboard-shell";

const NAV: DashNavItem[] = [
  { label: "Dashboard", href: "/mitra", icon: "dashboard", match: "/mitra" },
  { label: "Produk", href: "/mitra/products", icon: "products" },
  { label: "Pesanan", href: "/mitra/orders", icon: "orders" },
  { label: "Stempel Member", href: "/mitra/stamps", icon: "stamps" },
  { label: "Chat", href: "/chat", icon: "chat" },
  { label: "Laporan", href: "/mitra/reports", icon: "reports" },
  { label: "Toko", href: "/mitra/store", icon: "store" },
  { label: "Promosi", href: "/mitra/promotions", icon: "promotions" },
  { label: "Analitik", href: "/mitra/analytics", icon: "analytics" },
  { label: "Langganan", href: "/mitra/membership", icon: "membership" },
  { label: "Pengaturan", href: "/mitra/settings", icon: "settings" },
];

export default async function MitraLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole(["mitra"], "/mitra");
  return (
    <DashboardShell brandLabel="Dashboard Mitra" items={NAV} user={{ name: user.name, email: user.email }}>
      {children}
    </DashboardShell>
  );
}
