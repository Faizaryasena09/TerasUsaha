import Link from "next/link";
import { LayoutDashboard } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { initials } from "@/lib/format";
import { CustomerNav } from "./customer-nav";

export default async function CustomerLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("/customer/orders");
  return (
    <div className="container-page py-6 pb-28 md:pb-14">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-2xl bg-primary text-sm font-bold text-white">
            {initials(user.name)}
          </span>
          <div>
            <p className="text-xs font-medium text-muted">Area Pelanggan</p>
            <p className="font-display text-lg font-bold leading-tight text-ink">Halo, {user.name.split(" ")[0]}!</p>
          </div>
        </div>
        {user.role !== "customer" ? (
          <Link
            href={user.role === "admin" ? "/admin" : "/mitra"}
            className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-3 py-2 text-xs font-semibold text-primary-dark transition hover:bg-primary-soft"
          >
            <LayoutDashboard className="size-3.5" /> Buka Dashboard {user.role === "admin" ? "Admin" : "Mitra"}
          </Link>
        ) : null}
      </div>
      <div className="mt-5">
        <CustomerNav />
      </div>
      <div className="mt-6">{children}</div>
    </div>
  );
}
