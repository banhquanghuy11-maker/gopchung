"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, UserRound, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";

const MOBILE_NAV_ITEMS = [
  {
    href: "/dashboard",
    label: "Quỹ chung",
    icon: Home,
    isActive: (pathname: string) =>
      pathname === "/dashboard" || pathname.startsWith("/goals/"),
  },
  {
    href: "/budget",
    label: "Chi tiêu",
    icon: Wallet,
    isActive: (pathname: string) =>
      pathname === "/budget" || pathname.startsWith("/budget/"),
  },
  {
    href: "/profile",
    label: "Hồ sơ",
    icon: UserRound,
    isActive: (pathname: string) =>
      pathname === "/profile" ||
      pathname.startsWith("/profile/") ||
      pathname === "/admin" ||
      pathname.startsWith("/admin/"),
  },
];

export function MobileBottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Điều hướng di động"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-border/80 bg-card/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_-8px_rgba(15,23,42,0.12)]"
    >
      <div className="grid grid-cols-3 h-16">
        {MOBILE_NAV_ITEMS.map((item) => {
          const active = item.isActive(pathname);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-[44px] flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors active:scale-95",
                active
                  ? "text-primary font-bold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <span
                className={cn(
                  "flex h-7 w-14 items-center justify-center rounded-full transition-colors",
                  active ? "bg-primary/14" : "bg-transparent"
                )}
              >
                <Icon className="size-5" />
              </span>
              <span className="leading-none">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
