"use client";

import * as React from "react";
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Laptop,
  MoreHorizontal,
  MoreVertical,
  Share,
  Smartphone,
  SquarePlus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/toast-provider";
import type { PwaInstallState } from "@/hooks/usePwaInstall";

interface InstallInstructionsBlockProps {
  pwa: PwaInstallState;
  onInstalled?: () => void;
}

export function InstallInstructionsBlock({
  pwa,
  onInstalled,
}: InstallInstructionsBlockProps) {
  const toast = useToast();
  const [installing, setInstalling] = React.useState(false);

  const handleNativeInstall = async () => {
    setInstalling(true);
    const outcome = await pwa.triggerNativeInstall();
    setInstalling(false);
    if (outcome === "accepted") {
      toast.success("Đang cài đặt CoNest lên màn hình chính!");
      onInstalled?.();
    } else if (outcome === "unavailable") {
      toast.info("Trình duyệt hiện chưa hỗ trợ hộp thoại cài đặt tự động.");
    }
  };

  if (pwa.isStandalone) {
    return (
      <div className="rounded-2xl border border-border border-l-2 border-l-primary bg-muted/45 p-4 sm:p-5 flex items-start gap-3">
        <CheckCircle2 className="size-5 text-primary shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-semibold text-sm sm:text-base text-foreground">
            Bạn đã cài CoNest lên máy rồi — sẵn sàng sử dụng!
          </p>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            Mở thẳng từ biểu tượng ngoài màn hình chính để xem quỹ và quét
            VietQR nhanh hơn nhé.
          </p>
        </div>
      </div>
    );
  }

  if (pwa.isInAppBrowser) {
    return (
      <div className="rounded-2xl border border-accent-gold/55 border-l-2 border-l-accent-gold bg-accent-gold/[0.08] p-4 space-y-3">
        <div className="flex items-start gap-2.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-accent-gold/40 bg-card text-accent-gold">
            <ExternalLink className="size-4" />
          </span>
          <div className="space-y-0.5">
            <p className="font-semibold text-sm text-foreground">
              Bạn đang mở trong trình duyệt Zalo / Facebook
            </p>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Để cài CoNest thành ứng dụng trên màn hình chính, hãy chuyển sang
              trình duyệt gốc trước nhé:
            </p>
          </div>
        </div>

        <ol className="space-y-2 text-xs sm:text-sm text-foreground pl-1">
          <li className="flex items-center gap-2.5">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-accent-gold/50 bg-card font-semibold text-xs text-foreground">
              1
            </span>
            <span className="flex items-center gap-1 flex-wrap">
              Bấm biểu tượng{" "}
              <span className="inline-flex items-center gap-0.5 rounded-md bg-card px-1.5 py-0.5 font-semibold border border-border">
                <MoreHorizontal className="size-3.5" />
                ...
              </span>{" "}
              ở góc trên cùng
            </span>
          </li>
          <li className="flex items-center gap-2.5">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-accent-gold/50 bg-card font-semibold text-xs text-foreground">
              2
            </span>
            <span>
              Chọn <strong>Mở bằng trình duyệt (Safari / Chrome)</strong>
            </span>
          </li>
        </ol>
      </div>
    );
  }

  if (pwa.canPromptInstall) {
    return (
      <div className="rounded-2xl border border-border bg-muted/45 p-4 sm:p-5 space-y-3 text-center">
        <div className="mx-auto flex size-12 items-center justify-center rounded-xl border border-border bg-card text-primary">
          <Smartphone className="size-5" />
        </div>
        <div className="space-y-1">
          <p className="font-display font-semibold text-base text-foreground">
            Sẵn sàng cài đặt 1 chạm
          </p>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            Thêm biểu tượng CoNest ra màn hình chính để mở nhanh, không vướng
            thanh địa chỉ trình duyệt.
          </p>
        </div>
        <Button
          type="button"
          size="lg"
          disabled={installing}
          onClick={handleNativeInstall}
          className="w-full h-11 text-sm sm:text-base font-semibold rounded-xl"
        >
          <Download className="size-4" />
          Cài đặt CoNest ngay (1 chạm)
        </Button>
      </div>
    );
  }

  if (pwa.platform === "ios") {
    return (
      <div className="rounded-2xl border border-border bg-muted/40 p-4 space-y-3">
        <p className="text-sm font-bold text-foreground">
          Cách cài CoNest trên iPhone (Safari):
        </p>

        <ol className="space-y-2.5 text-xs sm:text-sm text-foreground">
          <li className="flex items-start gap-2.5">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary font-bold text-xs mt-0.5">
              1
            </span>
            <span className="leading-relaxed">
              Bấm nút{" "}
              <span className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-1.5 py-0.5 font-semibold align-middle">
                <Share className="size-3.5 text-sky-600 dark:text-sky-400" />
                Chia sẻ
              </span>{" "}
              ở thanh dưới cùng Safari.
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary font-bold text-xs mt-0.5">
              2
            </span>
            <span className="leading-relaxed">
              Cuộn xuống chọn{" "}
              <span className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-1.5 py-0.5 font-semibold align-middle">
                <SquarePlus className="size-3.5 text-foreground" />
                Thêm vào MH chính
              </span>
              .
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary font-bold text-xs mt-0.5">
              3
            </span>
            <span className="leading-relaxed">
              Bấm <strong>Thêm</strong> ở góc trên bên phải là xong!
            </span>
          </li>
        </ol>

        {pwa.isIosNonSafari && (
          <p className="rounded-xl border border-accent-gold/50 border-l-2 border-l-accent-gold bg-accent-gold/[0.08] px-3 py-2 text-xs text-foreground leading-relaxed">
            Lưu ý: Bạn đang dùng trình duyệt khác (như Chrome) trên iPhone — hãy
            mở trang này bằng <strong>Safari</strong> để cài được app đầy đủ
            nhất.
          </p>
        )}
      </div>
    );
  }

  if (pwa.platform === "android") {
    return (
      <div className="rounded-2xl border border-border bg-muted/40 p-4 space-y-3">
        <p className="text-sm font-bold text-foreground">
          Cách cài CoNest trên Android:
        </p>

        <ol className="space-y-2.5 text-xs sm:text-sm text-foreground">
          <li className="flex items-start gap-2.5">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary font-bold text-xs mt-0.5">
              1
            </span>
            <span className="leading-relaxed">
              Bấm dấu{" "}
              <span className="inline-flex items-center gap-0.5 rounded-md border border-border bg-card px-1.5 py-0.5 font-semibold align-middle">
                <MoreVertical className="size-3.5" />3 chấm
              </span>{" "}
              ở góc trên bên phải trình duyệt Chrome.
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary font-bold text-xs mt-0.5">
              2
            </span>
            <span className="leading-relaxed">
              Chọn <strong>Cài đặt ứng dụng</strong> hoặc{" "}
              <strong>Thêm vào màn hình chính</strong>.
            </span>
          </li>
        </ol>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border bg-muted/40 p-4 flex items-start gap-3">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <Laptop className="size-5" />
      </span>
      <div className="space-y-1 text-xs sm:text-sm">
        <p className="font-bold text-foreground">Dùng tiện nhất trên điện thoại</p>
        <p className="text-muted-foreground leading-relaxed">
          Trên Chrome/Edge máy tính, bạn có thể bấm biểu tượng cài đặt ở thanh
          địa chỉ. Hoặc mở CoNest bằng Safari (iPhone) / Chrome (Android) để
          ghim ra màn hình chính như ứng dụng thật.
        </p>
      </div>
    </div>
  );
}
