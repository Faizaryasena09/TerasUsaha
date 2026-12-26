"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  BarChart3,
  ClipboardList,
  Crown,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Megaphone,
  MessageCircle,
  MessageSquareWarning,
  Package,
  Settings,
  Stamp,
  Store,
  Tags,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { logoutAction } from "@/actions/auth.actions";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";

export type DashIcon =
  | "dashboard"
  | "products"
  | "orders"
  | "store"
  | "promotions"
  | "analytics"
  | "membership"
  | "settings"
  | "users"
  | "transactions"
  | "categories"
  | "chat"
  | "reports"
  | "stamps";

const ICONS: Record<DashIcon, LucideIcon> = {
  dashboard: LayoutDashboard,
  products: Package,
  orders: ClipboardList,
  store: Store,
  promotions: Megaphone,
  analytics: BarChart3,
  membership: Crown,
  settings: Settings,
  users: Users,
  transactions: Wallet,
  categories: Tags,
  chat: MessageCircle,
  reports: MessageSquareWarning,
  stamps: Stamp,
};

export interface DashNavItem {
  label: string;
  href: string;
  icon: DashIcon;
  /** Path prefix untuk status aktif (default: href). */
  match?: string;
}

const CREDIT = "Web ini dibuat oleh Faiz Resta Aryasena dan Girindhra Luhpari Absullah";

export function DashboardShell({
  brandLabel,
  items,
  user,
  accent = "primary",
  children,
}: {
  brandLabel: string;
  items: DashNavItem[];
  user: { name: string; email: string };
  accent?: "primary" | "amber";
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  function isActive(item: DashNavItem) {
    const prefix = item.match ?? item.href;
    if (item.match === "/admin" || item.match === "/mitra") return pathname === prefix;
    return pathname === prefix || pathname.startsWith(`${prefix}/`);
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      const res = await logoutAction();
      toast.success(res.message ?? "Anda telah keluar.");
      router.push("/");
      router.refresh();
    } catch {
      toast.error("Gagal keluar. Coba lagi.");
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="min-h-dvh bg-background">
      {/* Sidebar desktop */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-line bg-surface lg:flex">
        <div className="flex h-16 items-center border-b border-line px-5">
          <Logo href="/" />
        </div>
        <div className="px-5 pt-5">
          <p
            className={cn(
              "text-[11px] font-semibold uppercase tracking-[0.16em]",
              accent === "amber" ? "text-amber-700" : "text-primary",
            )}
          >
            {brandLabel}
          </p>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label={`Navigasi ${brandLabel}`}>
          {items.map((item) => {
            const Icon = ICONS[item.icon];
            const active = isActive(item);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? accent === "amber"
                      ? "bg-amber-50 font-semibold text-amber-900"
                      : "bg-primary-soft font-semibold text-primary-dark"
                    : "text-muted hover:bg-primary-soft hover:text-primary-dark",
                )}
              >
                <Icon className={cn("size-[18px] shrink-0", active ? "" : "opacity-75")} aria-hidden="true" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-line p-4">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary text-xs font-bold text-white">
              {initials(user.name)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-ink">{user.name}</p>
              <p className="truncate text-xs text-muted">{user.email}</p>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/">
                <ExternalLink className="size-3.5" /> Beranda
              </Link>
            </Button>
            <Button variant="ghost" size="sm" className="text-danger hover:bg-red-50 hover:text-danger" onClick={() => void handleLogout()} disabled={loggingOut}>
              <LogOut className="size-3.5" /> {loggingOut ? "Keluar…" : "Keluar"}
            </Button>
          </div>
          {/* Kredit pembuat: halus, tidak mengganggu navigasi */}
          <p className="mt-4 border-t border-line pt-3 text-[10px] leading-relaxed text-muted/80">{CREDIT}</p>
        </div>
      </aside>

      {/* Konten */}
      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 border-b border-line bg-surface">
          <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3 lg:hidden">
              <Logo href="/" />
            </div>
            <div className="hidden lg:block">
              <span
                className={cn(
                  "text-[11px] font-semibold uppercase tracking-[0.16em]",
                  accent === "amber" ? "text-amber-700" : "text-primary",
                )}
              >
                {brandLabel}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Button asChild variant="outline" size="sm" className="hidden sm:inline-flex">
                <Link href="/">
                  <ExternalLink className="size-3.5" /> Lihat Situs
                </Link>
              </Button>
              <Button variant="ghost" size="sm" className="text-danger hover:bg-red-50 hover:text-danger lg:hidden" onClick={() => void handleLogout()} disabled={loggingOut}>
                <LogOut className="size-3.5" /> {loggingOut ? "Keluar…" : "Keluar"}
              </Button>
              <span className="hidden size-9 place-items-center rounded-lg bg-primary text-xs font-bold text-white sm:grid lg:hidden">
                {initials(user.name)}
              </span>
            </div>
          </div>
          {/* Navigasi mobile */}
          <nav className="no-scrollbar flex gap-1 overflow-x-auto px-3 pb-2 lg:hidden" aria-label={`Navigasi ${brandLabel} mobile`}>
            {items.map((item) => {
              const Icon = ICONS[item.icon];
              const active = isActive(item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors",
                    active
                      ? accent === "amber"
                        ? "bg-amber-50 text-amber-900"
                        : "bg-primary-soft text-primary-dark"
                      : "text-muted hover:bg-primary-soft",
                  )}
                >
                  <Icon className="size-4" aria-hidden="true" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </header>
        <main className="mx-auto w-full max-w-6xl px-4 py-6 pb-16 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}

export function PageHeading({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-7 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-display text-2xl font-extrabold leading-tight tracking-[-0.025em] text-ink sm:text-[2rem]">{title}</h1>
        {description ? <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
