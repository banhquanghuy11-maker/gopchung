"use client";

import * as React from "react";
import { BellRing, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/toast-provider";
import { subscribeCurrentDevicePush } from "@/lib/pushClient";

interface PushPromptBannerProps {
  onDismissFor3Days: () => void;
  onDismissForever: () => void;
  onDismissSession: () => void;
  onSubscribed: () => void;
}

export function PushPromptBanner({
  onDismissFor3Days,
  onDismissForever,
  onDismissSession,
  onSubscribed,
}: PushPromptBannerProps) {
  const toast = useToast();
  const [enabling, setEnabling] = React.useState(false);

  const handleEnable = async () => {
    if (enabling) {
      return;
    }
    setEnabling(true);
    const result = await subscribeCurrentDevicePush();
    setEnabling(false);

    if (result.permission === "granted" && result.ok) {
      toast.success("Đã bật thông báo thành công!");
      onSubscribed();
      return;
    }

    if (result.permission === "denied") {
      toast.info(
        "Bạn có thể bật lại bất cứ lúc nào trong Cài đặt trình duyệt hoặc mục Hồ sơ."
      );
      onDismissSession();
      return;
    }

    if (result.permission === "default") {
      // Người dùng đóng hộp thoại quyền hoặc prompt hết hạn: đóng gọn, không báo lỗi đỏ
      onDismissSession();
      return;
    }

    // Các lỗi lưu server hiếm gặp khi đã granted
    toast.error(result.message);
    onDismissSession();
  };

  return (
    <div
      role="region"
      aria-label="Đề xuất bật thông báo đẩy"
      className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-5 inset-x-3 md:left-auto md:right-5 md:max-w-sm z-40 animate-in fade-in slide-in-from-bottom-3 duration-300"
    >
      <div className="relative overflow-hidden rounded-2xl border border-border bg-card/95 backdrop-blur-md shadow-[0_12px_32px_-12px_rgba(22,22,20,0.18)] p-4 pl-5 space-y-3">
        <span
          aria-hidden="true"
          className="absolute inset-y-0 left-0 w-[2px] bg-accent-gold"
        />
        <button
          type="button"
          onClick={onDismissFor3Days}
          aria-label="Đóng đề xuất thông báo"
          title="Để sau (3 ngày)"
          className="absolute top-2.5 right-2.5 flex size-9 sm:size-7 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
        >
          <X className="size-4" />
        </button>

        <div className="flex items-start gap-3 pr-8 sm:pr-6">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-border bg-muted text-primary">
            <BellRing className="size-5" />
          </span>
          <div className="space-y-1 min-w-0">
            <p className="font-display text-[15px] font-semibold text-foreground leading-snug">
              Bật thông báo quỹ gia đình?
            </p>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Nhận báo ngay khi người nhà góp tiền, khoản góp được duyệt hoặc có
              người thả tim động viên. Không gửi tin rác.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            disabled={enabling}
            onClick={handleEnable}
            className="h-9 flex-1 rounded-xl font-semibold"
          >
            {enabling ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Đang bật...
              </>
            ) : (
              "Bật thông báo ngay"
            )}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={enabling}
            onClick={onDismissFor3Days}
            className="h-9 rounded-xl font-medium"
          >
            Để sau
          </Button>
        </div>

        <div className="text-center">
          <button
            type="button"
            disabled={enabling}
            onClick={onDismissForever}
            className="text-[11px] font-medium text-muted-foreground hover:text-foreground underline-offset-2 hover:underline"
          >
            Không nhắc lại
          </button>
        </div>
      </div>
    </div>
  );
}
