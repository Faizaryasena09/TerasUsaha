"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  ChevronDown,
  LayoutDashboard,
  LogOut,
  MapPin,
  Package,
  Search,
  ShoppingBag,
  Sparkles,
  Store,
  User as UserIcon,
  Wallet,
  Gift,
} from "lucide-react";
import { toast } from "sonner";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CartDrawer } from "@/components/site/cart-drawer";
import { AiLauncher, OPEN_AI_EVENT } from "@/components/site/ai-launcher";
import { useCartStore, cartCount } from "@/stores/cart-store";
import { logoutAction } from "@/actions/auth.actions";
import { initials } from "@/lib/format";
import type { SafeUser } from "@/types/models";
import { cn } from "@/lib/utils";

const NAV = [
  { label: "Beranda", href: "/" },
  { label: "Jelajahi", href: "/explore" },
  { label: "Toko Mitra", href: "/stores" },
];

export function SiteHeader({ user }: { user: SafeUser | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);
  const items = useCartStore((s) => s.items);
  const openDrawer = useCartStore((s) => s.openDrawer);
  const count = cartCount(items);
  const hydrated = useCartStore((s) => s.hydrated);

  if (pathname.startsWith("/mitra") || pathname.startsWith("/admin")) return null;
  if (pathname.startsWith("/login") || pathname.startsWith("/register") || pathname.startsWith("/forgot-password")) {
    return null;
  }

  const dashboardHref = user?.role === "admin" ? "/admin" : user?.role === "mitra" ? "/mitra" : "/customer/orders";

  async function handleLogout() {
    setLoggingOut(true);
    try {
      const res = await logoutAction();
      useCartStore.getState().replaceItems([]);
      useCartStore.getState().setOwnerId(null);
      toast.success(res.message ?? "Anda telah keluar.");
      router.push("/");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-line/80 bg-surface/90 backdrop-blur-md">
        <div className="container-page flex h-16 items-center gap-3">
          <Logo />
          <nav className="ml-4 hidden items-center gap-1 lg:flex" aria-label="Navigasi utama">
            {NAV.map((item) => {
              const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "rounded-xl px-3.5 py-2 text-sm font-medium transition-colors",
                    active ? "bg-primary-light text-primary-dark" : "text-muted hover:bg-primary-soft hover:text-primary-dark",
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <form action="/explore" className="relative ml-auto hidden w-56 xl:block">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <input
              name="q"
              placeholder="Cari nasi goreng, kopi…"
              aria-label="Cari produk"
              className="h-9 w-full rounded-xl border border-line bg-background pl-9 pr-3 text-sm outline-none transition focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/15"
            />
          </form>

          <div className={cn("flex items-center gap-2", pathname === "/" ? "ml-auto xl:ml-0" : "ml-auto xl:ml-0")}>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event(OPEN_AI_EVENT))}
              className="hidden items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-800 transition hover:bg-amber-100 sm:inline-flex"
            >
              <Sparkles className="size-4" /> AI Koki
            </button>

            <button
              type="button"
              onClick={openDrawer}
              aria-label={`Buka keranjang (${count} item)`}
              className="relative grid size-10 place-items-center rounded-xl border border-line bg-surface text-ink transition hover:border-primary/40 hover:bg-primary-soft"
            >
              <ShoppingBag className="size-[18px]" />
              {hydrated && count > 0 ? (
                <span className="absolute -right-1.5 -top-1.5 grid min-w-5 place-items-center rounded-full bg-accent px-1 text-[10px] font-bold leading-5 text-ink shadow-sm">
                  {count > 99 ? "99+" : count}
                </span>
              ) : null}
            </button>

            {user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="flex items-center gap-2 rounded-xl border border-line bg-surface py-1.5 pl-1.5 pr-2.5 text-left transition hover:border-primary/40 hover:bg-primary-soft"
                    aria-label="Menu akun"
                  >
                    <span className="grid size-7 place-items-center rounded-lg bg-primary text-xs font-bold text-white">
                      {initials(user.name)}
                    </span>
                    <span className="hidden max-w-24 truncate text-sm font-semibold sm:block">{user.name.split(" ")[0]}</span>
                    <ChevronDown className="size-3.5 text-muted" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-60">
                  <DropdownMenuLabel>
                    <span className="block truncate text-sm font-semibold text-ink">{user.name}</span>
                    <span className="block truncate font-normal">{user.email}</span>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link href={dashboardHref}>
                      <LayoutDashboard /> {user.role === "admin" ? "Dashboard Admin" : user.role === "mitra" ? "Dashboard Mitra" : "Pesanan Saya"}
                    </Link>
                  </DropdownMenuItem>
                  {user.role !== "admin" ? (
                    <>
                      <DropdownMenuItem asChild>
                        <Link href="/customer/orders">
                          <Package /> Pesanan Saya
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link href="/customer/wallet">
                          <Wallet /> Dompet & Top Up
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link href="/customer/rewards">
                          <Gift /> Poin & Reward
                        </Link>
                      </DropdownMenuItem>
                    </>
                  ) : null}
                  <DropdownMenuItem asChild>
                    <Link href="/customer/profile">
                      <UserIcon /> Profil & Keamanan
                    </Link>
                  </DropdownMenuItem>
                  {user.role === "customer" ? (
                    <DropdownMenuItem asChild>
                      <Link href="/register?role=mitra">
                        <Store /> Daftarkan Usaha
                      </Link>
                    </DropdownMenuItem>
                  ) : null}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem disabled={loggingOut} onSelect={(e) => { e.preventDefault(); void handleLogout(); }} className="text-danger focus:bg-red-50 focus:text-danger">
                    <LogOut /> {loggingOut ? "Keluar…" : "Keluar"}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <div className="flex items-center gap-2">
                <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
                  <Link href="/login">Masuk</Link>
                </Button>
                <Button asChild size="sm">
                  <Link href="/register">Daftar</Link>
                </Button>
              </div>
            )}
          </div>
        </div>
      </header>

      <CartDrawer />
      <AiLauncher user={user} />

      {/* Navigasi bawah khusus mobile */}
      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
        aria-label="Navigasi bawah"
      >
        <div className="grid grid-cols-5">
          {[
            { href: "/", label: "Beranda", icon: Store },
            { href: "/explore", label: "Jelajahi", icon: Search },
            { href: "/stores", label: "Toko", icon: MapPin },
            { href: user ? "/customer/orders" : "/login", label: "Pesanan", icon: Package },
            { href: user ? "/customer/profile" : "/login", label: "Akun", icon: UserIcon },
          ].map((item) => {
            const Icon = item.icon;
            const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.label}
                href={item.href}
                className={cn(
                  "flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium",
                  active ? "text-primary" : "text-muted",
                )}
              >
                <Icon className="size-5" />
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
