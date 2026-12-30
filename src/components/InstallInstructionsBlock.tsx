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
      <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/90 dark:bg-emerald-950/50 p-4 sm:p-5 flex items-start gap-3">
        <CheckCircle2 className="size-6 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-bold text-sm sm:text-base text-emerald-950 dark:text-emerald-100">
            Bạn đã cài CoNest lên máy rồi — sẵn sàng sử dụng!
          </p>
          <p className="text-xs sm:text-sm text-emerald-800/90 dark:text-emerald-300/90 leading-relaxed">
            Mở thẳng từ biểu tượng ngoài màn hình chính để xem quỹ và quét
            VietQR nhanh hơn nhé.
          </p>
        </div>
      </div>
    );
  }

  if (pwa.isInAppBrowser) {
    return (
      <div className="rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50/90 dark:bg-amber-950/50 p-4 space-y-3">
        <div className="flex items-start gap-2.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-amber-200/80 dark:bg-amber-900/70 text-amber-900 dark:text-amber-200">
            <ExternalLink className="size-4" />
          </span>
          <div className="space-y-0.5">
            <p className="font-bold text-sm text-amber-950 dark:text-amber-100">
              Bạn đang mở trong trình duyệt Zalo / Facebook
            </p>
            <p className="text-xs text-amber-900/90 dark:text-amber-200/90 leading-relaxed">
              Để cài CoNest thành ứng dụng trên màn hình chính, hãy chuyển sang
              trình duyệt gốc trước nhé:
            </p>
          </div>
        </div>

        <ol className="space-y-2 text-xs sm:text-sm text-amber-950 dark:text-amber-100 pl-1">
          <li className="flex items-center gap-2.5">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-amber-300/80 dark:bg-amber-800 font-bold text-xs">
              1
            </span>
            <span className="flex items-center gap-1 flex-wrap">
              Bấm biểu tượng{" "}
              <span className="inline-flex items-center gap-0.5 rounded-md bg-white/80 dark:bg-slate-800 px-1.5 py-0.5 font-bold border border-amber-300 dark:border-amber-700">
                <MoreHorizontal className="size-3.5" />
                ...
              </span>{" "}
              ở góc trên cùng
            </span>
          </li>
          <li className="flex items-center gap-2.5">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-amber-300/80 dark:bg-amber-800 font-bold text-xs">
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
      <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/70 dark:bg-emerald-950/40 p-4 sm:p-5 space-y-3 text-center">
        <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-sm shadow-primary/25">
          <Smartphone className="size-6" />
        </div>
        <div className="space-y-1">
          <p className="font-bold text-base text-foreground">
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
          className="w-full h-12 text-base font-bold rounded-xl shadow-md shadow-primary/25"
        >
          <Download className="size-5" />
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
          <p className="rounded-xl border border-amber-300/80 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 px-3 py-2 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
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
