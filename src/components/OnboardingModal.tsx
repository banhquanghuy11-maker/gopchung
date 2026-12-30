"use client";

import * as React from "react";
import {
  ArrowLeft,
  ArrowRight,
  BellRing,
  CheckCircle2,
  Loader2,
  Lock,
  QrCode,
  ShieldCheck,
  Smartphone,
  Users,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { InstallInstructionsBlock } from "@/components/InstallInstructionsBlock";
import { useToast } from "@/components/toast-provider";
import type { PwaInstallState } from "@/hooks/usePwaInstall";
import { subscribeCurrentDevicePush } from "@/lib/pushClient";
import { cn } from "@/lib/utils";

interface OnboardingModalProps {
  open: boolean;
  onClose: () => void;
  pwa: PwaInstallState;
  initialStep?: number;
  canOfferPush?: boolean;
  onDismissPushFor3Days?: () => void;
}

const TOTAL_STEPS = 4;

export function OnboardingModal({
  open,
  onClose,
  pwa,
  initialStep = 0,
  canOfferPush = false,
  onDismissPushFor3Days,
}: OnboardingModalProps) {
  const toast = useToast();
  const [step, setStep] = React.useState(initialStep);
  const [enablingPush, setEnablingPush] = React.useState(false);
  const [pushActivated, setPushActivated] = React.useState(false);

  const handleEnablePushInOnboarding = async () => {
    setEnablingPush(true);
    const result = await subscribeCurrentDevicePush();
    setEnablingPush(false);
    if (result.ok) {
      setPushActivated(true);
      toast.success("Đã bật thông báo thành công!");
    } else if (result.permission === "denied") {
      toast.info(
        "Bạn có thể bật lại bất cứ lúc nào trong Cài đặt trình duyệt hoặc mục Hồ sơ."
      );
    }
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      pwa.markOnboardingDone();
      onClose();
    }
  };

  const handleSkip = () => {
    pwa.markOnboardingDone();
    onClose();
  };

  const handleFinish = () => {
    pwa.markOnboardingDone();
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="sm:max-w-md p-0 overflow-hidden rounded-3xl border border-border bg-card shadow-2xl gap-0"
      >
        {/* Thanh trên: chấm tiến độ + nút Bỏ qua */}
        <div className="flex items-center justify-between px-5 pt-4 pb-2">
          <div className="flex items-center gap-1.5" aria-label={`Bước ${step + 1} / ${TOTAL_STEPS}`}>
            {Array.from({ length: TOTAL_STEPS }).map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setStep(idx)}
                aria-label={`Chuyển tới bước ${idx + 1}`}
                className={cn(
                  "h-2 rounded-full transition-all duration-200",
                  idx === step
                    ? "w-7 bg-primary"
                    : idx < step
                      ? "w-2 bg-primary/45"
                      : "w-2 bg-slate-200 dark:bg-slate-700"
                )}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={handleSkip}
            className="text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors px-2 py-1 rounded-lg hover:bg-muted"
          >
            Bỏ qua
          </button>
        </div>

        {/* Nội dung 4 bước */}
        <div className="px-5 sm:px-6 pb-5 pt-2 min-h-[340px] flex flex-col justify-between">
          {step === 0 && (
            <div className="space-y-4">
              <div className="relative h-40 w-full overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/covers/house.png"
                  alt="Chào mừng đến với CoNest"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
                <div className="absolute bottom-3 left-3.5 right-3.5 text-white">
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/20 backdrop-blur-xs px-2.5 py-0.5 text-[11px] font-semibold">
                    Chào mừng thành viên mới
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <DialogTitle className="text-xl sm:text-2xl font-bold text-foreground leading-snug">
                  Chào mừng đến với CoNest
                </DialogTitle>
                <DialogDescription className="text-sm text-muted-foreground leading-relaxed">
                  Cùng gia đình góp quỹ xây nhà, mua xe, chạm ước mơ —{" "}
                  <strong className="text-foreground">
                    sổ theo dõi minh bạch
                  </strong>
                  , tiền thật nằm tại ngân hàng gia đình, ứng dụng{" "}
                  <strong className="text-foreground">không giữ tiền hộ</strong>.
                </DialogDescription>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <DialogTitle className="text-xl font-bold text-foreground">
                  3 thao tác cơ bản trong 30 giây
                </DialogTitle>
                <DialogDescription className="text-sm text-muted-foreground">
                  Ai trong nhà mở điện thoại lên cũng dùng được ngay.
                </DialogDescription>
              </div>

              <div className="space-y-3">
                <div className="flex items-start gap-3 rounded-2xl border border-border bg-muted/35 p-3.5">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300">
                    <Users className="size-5" />
                  </span>
                  <div className="space-y-0.5">
                    <p className="text-sm font-bold text-foreground">
                      1. Tạo quỹ hoặc vào bằng link mời Zalo
                    </p>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      Chỉ cần bấm vào link người nhà gửi là tham gia 1 chạm.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-2xl border border-border bg-muted/35 p-3.5">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sky-100 dark:bg-sky-950/70 text-sky-700 dark:text-sky-300">
                    <QrCode className="size-5" />
                  </span>
                  <div className="space-y-0.5">
                    <p className="text-sm font-bold text-foreground">
                      2. Quét mã VietQR &amp; gửi ảnh biên lai
                    </p>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      Mã QR tự điền sẵn số tiền và nội dung chuyển khoản miễn
                      phí.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-2xl border border-border bg-muted/35 p-3.5">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300">
                    <CheckCircle2 className="size-5" />
                  </span>
                  <div className="space-y-0.5">
                    <p className="text-sm font-bold text-foreground">
                      3. Thủ quỹ xác nhận là tự cập nhật
                    </p>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      Tổng quỹ, cột mốc và tỷ trọng từng người tự cộng minh
                      bạch.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div className="mx-auto mt-2 flex size-16 items-center justify-center rounded-3xl bg-primary/12 text-primary">
                <Lock className="size-8" />
              </div>

              <div className="text-center space-y-2">
                <DialogTitle className="text-xl font-bold text-foreground">
                  Chi tiêu cá nhân riêng tư tuyệt đối
                </DialogTitle>
                <DialogDescription className="text-sm text-muted-foreground leading-relaxed">
                  Mục <strong className="text-foreground">Chi tiêu của tôi</strong>{" "}
                  giúp tự tính hôm nay bạn được tiêu tối đa bao nhiêu mỗi ngày
                  sau khi trừ tiền góp quỹ.
                </DialogDescription>
              </div>

              <div className="space-y-2.5">
                <div className="rounded-2xl border border-emerald-200/80 dark:border-emerald-800/80 bg-emerald-50/70 dark:bg-emerald-950/45 p-3.5 flex items-center gap-3">
                  <Wallet className="size-5 text-emerald-700 dark:text-emerald-300 shrink-0" />
                  <p className="text-xs sm:text-sm text-emerald-950 dark:text-emerald-100 font-medium">
                    Lương tháng, chi phí cố định và chi tiêu vặt không bao giờ
                    chia sẻ sang quỹ gia đình.
                  </p>
                </div>
                <div className="rounded-2xl border border-border bg-muted/35 p-3.5 flex items-center gap-3">
                  <ShieldCheck className="size-5 text-primary shrink-0" />
                  <p className="text-xs sm:text-sm text-muted-foreground">
                    Bạn có thể bấm biểu tượng <strong className="text-foreground">Con mắt</strong> trên
                    thanh trên cùng để ẩn nhanh số tiền khi mở ở nơi đông người.
                  </p>
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary mt-0.5">
                  <Smartphone className="size-5" />
                </span>
                <div className="space-y-1">
                  <DialogTitle className="text-xl font-bold text-foreground">
                    Cài CoNest lên điện thoại
                  </DialogTitle>
                  <DialogDescription className="text-sm text-muted-foreground">
                    Ghim ra màn hình chính để mở nhanh 1 chạm như ứng dụng thật.
                  </DialogDescription>
                </div>
              </div>

              <InstallInstructionsBlock pwa={pwa} onInstalled={handleFinish} />

              {canOfferPush && !pwa.isInAppBrowser && (
                <div className="rounded-2xl border border-emerald-200/90 dark:border-emerald-800/80 bg-emerald-50/70 dark:bg-emerald-950/40 p-3.5 space-y-2.5">
                  <div className="flex items-start gap-2.5">
                    <BellRing className="size-4 text-primary shrink-0 mt-0.5" />
                    <p className="text-xs text-foreground leading-relaxed">
                      {pushActivated
                        ? "Đã bật thông báo khi có người góp quỹ!"
                        : "Nhận báo ngay khi người nhà góp tiền, được duyệt hoặc thả tim động viên."}
                    </p>
                  </div>
                  {!pushActivated && (
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        disabled={enablingPush}
                        onClick={handleEnablePushInOnboarding}
                        className="h-9 flex-1 rounded-xl font-bold text-xs"
                      >
                        {enablingPush ? (
                          <>
                            <Loader2 className="size-3.5 animate-spin" />
                            Đang bật...
                          </>
                        ) : (
                          "Bật thông báo khi có người góp quỹ"
                        )}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={enablingPush}
                        onClick={() => {
                          onDismissPushFor3Days?.();
                          handleFinish();
                        }}
                        className="h-9 rounded-xl text-xs font-semibold text-muted-foreground"
                      >
                        Để sau
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Hàng nút điều hướng dưới đáy */}
          <div className="flex items-center justify-between gap-2 pt-5 mt-2 border-t border-border/70">
            {step > 0 ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                className="h-11 rounded-xl font-semibold"
              >
                <ArrowLeft className="size-4" />
                Quay lại
              </Button>
            ) : (
              <div />
            )}

            {step < TOTAL_STEPS - 1 ? (
              <Button
                type="button"
                onClick={() => setStep((s) => Math.min(TOTAL_STEPS - 1, s + 1))}
                className="h-11 px-6 rounded-xl font-bold"
              >
                Tiếp theo
                <ArrowRight className="size-4" />
              </Button>
            ) : (
              <Button
                type="button"
                onClick={handleFinish}
                className="h-11 px-6 rounded-xl font-bold shadow-sm shadow-primary/25"
              >
                Bắt đầu ngay
                <ArrowRight className="size-4" />
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
