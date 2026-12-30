"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Calculator, Home, LogOut, Wallet } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { Button } from "@/components/ui/button";
import { signOutAction } from "@/app/auth/actions";
import { UserAvatar } from "@/components/UserAvatar";
import { NotificationBell } from "@/components/NotificationBell";
import { PrivacyToggleButton } from "@/components/PrivacyProvider";
import { ThemeToggleButton } from "@/components/ThemeProvider";
import { HelpMenuButton } from "@/components/HelpMenuButton";
import { cn } from "@/lib/utils";

interface AppNavProps {
  userId?: string;
  displayName?: string;
  avatarUrl?: string | null;
}

const NAV_ITEMS = [
  {
    href: "/dashboard",
    label: "Quỹ gia đình",
    mobileLabel: "Quỹ",
    icon: Home,
    isActive: (pathname: string) =>
      pathname === "/dashboard" || pathname.startsWith("/goals/"),
  },
  {
    href: "/budget",
    label: "Chi tiêu của tôi",
    mobileLabel: "Chi tiêu",
    icon: Wallet,
    isActive: (pathname: string) =>
      pathname === "/budget" || pathname.startsWith("/budget/"),
  },
  {
    href: "/",
    label: "Tính nhanh",
    mobileLabel: "Tính nhanh",
    icon: Calculator,
    isActive: (pathname: string) => pathname === "/",
  },
];

export function AppNav({ userId, displayName, avatarUrl }: AppNavProps) {
  const pathname = usePathname();
  const isProfileActive = pathname === "/profile";

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <BrandLogo href="/dashboard" />
            <nav
              className="hidden md:flex items-center gap-1"
              aria-label="Điều hướng chính"
            >
              {NAV_ITEMS.map((item) => {
                const active = item.isActive(pathname);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors",
                      active
                        ? "bg-primary/12 text-primary"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                  >
                    <Icon className="size-4" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-1 sm:gap-2">
            <HelpMenuButton />
            <PrivacyToggleButton className="size-8 sm:size-9" />
            <ThemeToggleButton className="size-8 sm:size-9" />
            <NotificationBell userId={userId} />

            <Link
              href="/profile"
              title="Tài khoản của tôi"
              className={cn(
                "inline-flex items-center gap-2 rounded-full border p-0.5 sm:p-1 sm:pr-3 text-sm font-semibold transition-colors",
                isProfileActive
                  ? "border-primary/40 bg-primary/10 text-primary"
                  : "border-border bg-card text-foreground hover:bg-muted/70"
              )}
            >
              <UserAvatar
                userId={userId}
                name={displayName}
                avatarUrl={avatarUrl}
                size="sm"
              />
              <span className="hidden sm:inline-block max-w-[120px] truncate">
                {displayName || "Tài khoản"}
              </span>
            </Link>

            <form action={signOutAction}>
              <Button
                type="submit"
                variant="outline"
                size="sm"
                aria-label="Đăng xuất"
                className="h-8 sm:h-9 bg-card text-sm font-medium px-2 sm:px-3"
              >
                <LogOut className="size-4" />
                <span className="hidden sm:inline">Đăng xuất</span>
              </Button>
            </form>
          </div>
        </div>
      </header>

      <nav
        aria-label="Điều hướng di động"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-border bg-card/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-3 h-16">
          {NAV_ITEMS.map((item) => {
            const active = item.isActive(pathname);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 text-xs font-medium transition-colors",
                  active
                    ? "text-primary font-bold"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <span
                  className={cn(
                    "flex h-7 w-14 items-center justify-center rounded-full transition-colors",
                    active ? "bg-primary/12" : "bg-transparent"
                  )}
                >
                  <Icon className="size-5" />
                </span>
                <span className="leading-none">{item.mobileLabel}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
