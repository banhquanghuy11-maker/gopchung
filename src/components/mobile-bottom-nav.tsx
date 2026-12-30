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
      className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-border/80 bg-background/88 backdrop-blur-md pb-[env(safe-area-inset-bottom)] shadow-[0_-1px_12px_rgba(22,22,20,0.04)]"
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
                "relative flex min-h-[44px] flex-col items-center justify-center gap-1 text-[11px] transition-colors active:scale-95",
                active
                  ? "text-primary font-semibold"
                  : "text-muted-foreground font-medium hover:text-foreground"
              )}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 left-1/2 h-[2px] w-8 -translate-x-1/2 rounded-b-full bg-accent-gold"
                />
              )}
              <Icon className="size-5" strokeWidth={active ? 2.1 : 1.75} />
              <span className="leading-none">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
