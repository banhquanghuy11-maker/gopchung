"use client";

import { Download, Smartphone, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PwaInstallState } from "@/hooks/usePwaInstall";

interface InstallAppBannerProps {
  pwa: PwaInstallState;
  mode?: "in_app_browser" | "install_pwa";
  onOpenInstallGuide: () => void;
}

export function InstallAppBanner({
  pwa,
  mode,
  onOpenInstallGuide,
}: InstallAppBannerProps) {
  const isInApp = mode === "in_app_browser" || pwa.isInAppBrowser;
  const handlePrimaryClick = async () => {
    if (!isInApp && pwa.canPromptInstall) {
      const outcome = await pwa.triggerNativeInstall();
      if (outcome !== "unavailable") {
        return;
      }
    }
    onOpenInstallGuide();
  };

  return (
    <div
      role="region"
      aria-label="Nhắc cài đặt ứng dụng CoNest"
      className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-4 inset-x-3 md:left-auto md:right-4 md:max-w-sm z-40"
    >
      <div className="relative overflow-hidden rounded-2xl border border-border bg-card/95 backdrop-blur-md shadow-[0_10px_28px_-12px_rgba(22,22,20,0.16)] p-3 pl-4 flex items-center gap-2.5 sm:gap-3">
        <span
          aria-hidden="true"
          className="absolute inset-y-0 left-0 w-[2px] bg-accent-gold"
        />
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-border bg-muted text-primary">
          <Smartphone className="size-5" />
        </span>

        <div className="min-w-0 flex-1">
          <p className="text-xs sm:text-sm font-semibold text-foreground truncate">
            {isInApp
              ? "Mở bằng trình duyệt gốc"
              : "Cài CoNest lên màn hình chính"}
          </p>
          <p className="text-[11px] text-muted-foreground truncate">
            {isInApp
              ? "Để cài app & nhận thông báo đẩy"
              : mode === "install_pwa"
                ? "Thêm ra màn hình chính để bật thông báo"
                : "Mở nhanh 1 chạm như app thật"}
          </p>
        </div>

        <Button
          type="button"
          size="sm"
          onClick={handlePrimaryClick}
          className="h-9 sm:h-8 rounded-xl px-3 text-xs font-semibold shrink-0"
        >
          {!isInApp && pwa.canPromptInstall ? (
            <>
              <Download className="size-3.5" />
              Cài ngay
            </>
          ) : (
            "Xem cách cài"
          )}
        </Button>

        <button
          type="button"
          onClick={pwa.dismissInstallFor3Days}
          aria-label="Ẩn thông báo cài app trong 3 ngày"
          title="Để sau (3 ngày)"
          className="flex size-9 sm:size-7 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
        >
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}
