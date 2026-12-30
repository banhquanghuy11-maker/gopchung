"use client";

import * as React from "react";
import { Loader2, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { signOutAction } from "@/app/auth/actions";
import { unsubscribeCurrentDevicePush } from "@/lib/pushClient";
import { cn } from "@/lib/utils";

interface SignOutButtonProps {
  showLabel?: boolean;
  className?: string;
}

export function SignOutButton({
  showLabel = false,
  className,
}: SignOutButtonProps = {}) {
  const [signingOut, setSigningOut] = React.useState(false);

  const handleSignOut = async () => {
    if (signingOut) {
      return;
    }
    setSigningOut(true);
    try {
      // Hủy đăng ký push của thiết bị này trước khi đăng xuất để máy dùng chung không nhận nhầm thông báo.
      await Promise.race([
        unsubscribeCurrentDevicePush(),
        new Promise((resolve) => window.setTimeout(resolve, 1200)),
      ]);
    } catch {
      // Không chặn đăng xuất nếu mạng chập chờn
    }
    await signOutAction();
  };

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={signingOut}
      onClick={handleSignOut}
      aria-label="Đăng xuất"
      className={cn(
        "h-9 rounded-xl bg-card text-sm font-medium px-2.5 sm:px-3",
        className
      )}
    >
      {signingOut ? (
        <Loader2 className="size-4 animate-spin" />
      ) : (
        <LogOut className="size-4" />
      )}
      <span className={showLabel ? "inline" : "hidden sm:inline"}>Đăng xuất</span>
    </Button>
  );
}
