"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Gift, MessageSquareWarning, Package, Stamp, User as UserIcon, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";

const ITEMS = [
  { label: "Pesanan Saya", href: "/customer/orders", icon: Package },
  { label: "Stempel Member", href: "/customer/stamps", icon: Stamp },
  { label: "Dompet & Top Up", href: "/customer/wallet", icon: Wallet },
  { label: "Poin & Reward", href: "/customer/rewards", icon: Gift },
  { label: "Profil & Keamanan", href: "/customer/profile", icon: UserIcon },
  { label: "Laporan", href: "/customer/reports", icon: MessageSquareWarning },
];

export function CustomerNav() {
  const pathname = usePathname();
  return (
    <nav className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" aria-label="Navigasi area pelanggan">
      {ITEMS.map((item) => {
        const Icon = item.icon;
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-semibold transition-colors",
              active
                ? "border-primary bg-primary text-white shadow-sm"
                : "border-line bg-surface text-muted hover:border-primary/30 hover:bg-primary-soft hover:text-primary-dark",
            )}
          >
            <Icon className="size-4" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
