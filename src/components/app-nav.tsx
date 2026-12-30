"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Calculator, Home, Wallet } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { UserAvatar } from "@/components/UserAvatar";
import { NotificationBell } from "@/components/NotificationBell";
import { PrivacyToggleButton } from "@/components/PrivacyProvider";
import { ThemeToggleButton } from "@/components/ThemeProvider";
import { HelpMenuButton } from "@/components/HelpMenuButton";
import { MobileBottomNav } from "@/components/mobile-bottom-nav";
import { SignOutButton } from "@/components/SignOutButton";
import { cn } from "@/lib/utils";

interface AppNavProps {
  userId?: string;
  displayName?: string;
  avatarUrl?: string | null;
}

const DESKTOP_NAV_ITEMS = [
  {
    href: "/dashboard",
    label: "Quỹ gia đình",
    icon: Home,
    isActive: (pathname: string) =>
      pathname === "/dashboard" || pathname.startsWith("/goals/"),
  },
  {
    href: "/budget",
    label: "Chi tiêu của tôi",
    icon: Wallet,
    isActive: (pathname: string) =>
      pathname === "/budget" || pathname.startsWith("/budget/"),
  },
  {
    href: "/",
    label: "Tính nhanh",
    icon: Calculator,
    isActive: (pathname: string) => pathname === "/",
  },
];

export function AppNav({ userId, displayName, avatarUrl }: AppNavProps) {
  const pathname = usePathname();
  const isProfileActive = pathname === "/profile";

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/85 backdrop-blur-md pt-safe">
        <div className="mx-auto flex h-14 sm:h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-6 min-w-0">
            <BrandLogo href="/dashboard" />
            <nav
              className="hidden md:flex items-center gap-1"
              aria-label="Điều hướng chính"
            >
              {DESKTOP_NAV_ITEMS.map((item) => {
                const active = item.isActive(pathname);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "relative inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm transition-colors",
                      active
                        ? "bg-muted text-primary font-semibold"
                        : "font-medium text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                    )}
                  >
                    <Icon className="size-4" />
                    {item.label}
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-3.5 bottom-0.5 h-[2px] rounded-full bg-accent-gold"
                      />
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <HelpMenuButton className="hidden md:inline-flex" />
            <PrivacyToggleButton className="size-10 sm:size-9" />
            <ThemeToggleButton className="size-10 sm:size-9" />
            <NotificationBell userId={userId} />

            <Link
              href="/profile"
              title="Tài khoản của tôi"
              className={cn(
                "hidden md:inline-flex items-center gap-2 rounded-xl border p-1 pr-3 text-sm font-medium transition-colors",
                isProfileActive
                  ? "border-primary/40 bg-muted text-primary font-semibold"
                  : "border-border bg-card text-foreground hover:bg-muted"
              )}
            >
              <UserAvatar
                userId={userId}
                name={displayName}
                avatarUrl={avatarUrl}
                size="sm"
              />
              <span className="max-w-[120px] truncate">
                {displayName || "Tài khoản"}
              </span>
            </Link>

            <div className="hidden md:block">
              <SignOutButton />
            </div>
          </div>
        </div>
      </header>

      <MobileBottomNav />
    </>
  );
}
