"use client";

import * as React from "react";
import {
  AlertTriangle,
  Bell,
  BellOff,
  Loader2,
  Send,
  Smartphone,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useGuide } from "@/components/GuideProvider";
import { useToast } from "@/components/toast-provider";
import {
  getCurrentPushStatus,
  sendTestPushToSelf,
  subscribeCurrentDevicePush,
  unsubscribeCurrentDevicePush,
  type PushSupportState,
} from "@/lib/pushClient";
import { cn } from "@/lib/utils";

export function PushSettingsCard() {
  const { pwa, openInstallGuide } = useGuide();
  const toast = useToast();
  const [status, setStatus] = React.useState<PushSupportState>("default");
  const [checking, setChecking] = React.useState(true);
  const [busy, setBusy] = React.useState(false);
  const [testing, setTesting] = React.useState(false);

  const refreshStatus = React.useCallback(async () => {
    const next = await getCurrentPushStatus();
    setStatus(next);
    setChecking(false);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const next = await getCurrentPushStatus();
      if (!cancelled) {
        setStatus(next);
        setChecking(false);
      }
    };
    void load();

    const handleSync = () => {
      void refreshStatus();
    };
    window.addEventListener("conest-push-status-change", handleSync);
    return () => {
      cancelled = true;
      window.removeEventListener("conest-push-status-change", handleSync);
    };
  }, [refreshStatus]);

  const isSubscribed = status === "subscribed";
  const needsIosInstall =
    pwa.ready && pwa.platform === "ios" && !pwa.isStandalone;

  const handleToggle = async () => {
    if (busy || checking) {
      return;
    }

    if (needsIosInstall) {
      openInstallGuide();
      return;
    }

    setBusy(true);
    if (isSubscribed) {
      const ok = await unsubscribeCurrentDevicePush();
      setBusy(false);
      if (ok) {
        setStatus("default");
        toast.success("Đã tắt thông báo đẩy trên thiết bị này.");
      } else {
        toast.error("Chưa tắt được thông báo đẩy.");
      }
      return;
    }

    const result = await subscribeCurrentDevicePush();
    setBusy(false);
    setStatus(result.status);
    if (result.ok) {
      toast.success(result.message);
    } else {
      toast.error(result.message);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    const result = await sendTestPushToSelf();
    setTesting(false);
    if (result.ok) {
      toast.success(result.message);
    } else {
      toast.error(result.message);
    }
  };

  return (
    <Card className="rounded-2xl shadow-sm bg-white dark:bg-slate-900 dark:border-slate-800">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center gap-2">
          {isSubscribed ? (
            <Bell className="size-5 text-primary" />
          ) : (
            <BellOff className="size-5 text-muted-foreground" />
          )}
          Thông báo đẩy trên điện thoại
        </CardTitle>
        <CardDescription>
          Nhận thông báo tức thì ra màn hình khóa khi có người góp quỹ, duyệt
          tiền hoặc thả cảm xúc động viên.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {needsIosInstall && (
          <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/90 dark:bg-amber-950/50 p-3.5 space-y-2.5">
            <div className="flex items-start gap-2.5">
              <Smartphone className="size-4 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" />
              <p className="text-xs sm:text-sm text-amber-950 dark:text-amber-100 leading-relaxed">
                Trên iPhone, hãy thêm CoNest ra màn hình chính trước rồi mở từ
                biểu tượng đó để bật thông báo.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={openInstallGuide}
              className="h-8 rounded-lg bg-white dark:bg-slate-800 text-xs font-semibold"
            >
              Xem hướng dẫn cài app
            </Button>
          </div>
        )}

        {status === "denied" && (
          <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3.5 flex items-start gap-2.5 text-xs sm:text-sm text-destructive">
            <AlertTriangle className="size-4 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Quyền thông báo đang bị chặn. Hãy mở{" "}
              <strong>Cài đặt trình duyệt / điện thoại</strong> →{" "}
              <strong>Thông báo</strong> → cho phép <strong>CoNest</strong> rồi
              tải lại trang.
            </p>
          </div>
        )}

        {status === "unsupported" && !needsIosInstall && (
          <p className="text-xs sm:text-sm text-muted-foreground rounded-xl border border-border bg-muted/40 p-3">
            Trình duyệt hiện tại chưa hỗ trợ Web Push. Bạn vẫn nhận đầy đủ thông
            báo tức thì trong quả chuông khi mở ứng dụng.
          </p>
        )}

        {status === "missing-key" && (
          <p className="text-xs sm:text-sm text-muted-foreground rounded-xl border border-border bg-muted/40 p-3">
            Chưa cấu hình khóa `NEXT_PUBLIC_VAPID_PUBLIC_KEY` trên môi trường
            hiện tại.
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/30 px-4 py-3">
          <div className="space-y-0.5">
            <p className="text-sm font-bold text-foreground">
              {checking
                ? "Đang kiểm tra trạng thái..."
                : isSubscribed
                  ? "Đang bật trên thiết bị này"
                  : "Đang tắt trên thiết bị này"}
            </p>
            <p className="text-xs text-muted-foreground">
              Hoàn toàn miễn phí, không qua ứng dụng bên thứ ba.
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={isSubscribed}
            aria-label="Bật hoặc tắt thông báo đẩy trên điện thoại"
            disabled={
              checking ||
              busy ||
              (!needsIosInstall &&
                (status === "unsupported" ||
                  status === "missing-key" ||
                  status === "denied"))
            }
            onClick={handleToggle}
            className={cn(
              "relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50",
              isSubscribed ? "bg-primary" : "bg-slate-300 dark:bg-slate-700"
            )}
          >
            <span
              className={cn(
                "inline-block size-5 transform rounded-full bg-white shadow transition-transform",
                isSubscribed ? "translate-x-6" : "translate-x-1"
              )}
            />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={busy || testing || !isSubscribed}
            onClick={handleTest}
            className="h-10 rounded-xl font-semibold"
          >
            {testing ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Đang gửi thử...
              </>
            ) : (
              <>
                <Send className="size-4" />
                Gửi thử thông báo
              </>
            )}
          </Button>
          {busy && (
            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin" />
              Đang cập nhật...
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
