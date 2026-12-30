"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  BellRing,
  CalendarClock,
  CheckCheck,
  Loader2,
  Megaphone,
  X,
} from "lucide-react";
import { markNotificationsReadAction } from "@/app/goals/actions";
import { useGuide } from "@/components/GuideProvider";
import { useToast } from "@/components/toast-provider";
import {
  getCurrentPushStatus,
  subscribeCurrentDevicePush,
  type PushSupportState,
} from "@/lib/pushClient";
import { sanitizeInternalLink } from "@/lib/pushSecurity";
import type { NotificationRow } from "@/types/database";
import { createClient } from "@/utils/supabase/client";
import { cn } from "@/lib/utils";

interface NotificationBellProps {
  userId?: string;
}

function formatRelativeTimeVN(isoDate: string): string {
  const createdMs = new Date(isoDate).getTime();
  if (!Number.isFinite(createdMs)) {
    return "";
  }
  const diffSec = Math.max(0, Math.floor((Date.now() - createdMs) / 1000));
  if (diffSec < 60) {
    return "Vừa xong";
  }
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) {
    return `${diffMin} phút trước`;
  }
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) {
    return `${diffHour} giờ trước`;
  }
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 30) {
    return `${diffDay} ngày trước`;
  }
  const d = new Date(createdMs);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${dd}/${mm}/${d.getFullYear()}`;
}

export function NotificationBell({ userId }: NotificationBellProps) {
  const router = useRouter();
  const toast = useToast();
  const { pwa, openInstallGuide } = useGuide();
  const [open, setOpen] = React.useState(false);
  const [items, setItems] = React.useState<NotificationRow[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [markingAll, setMarkingAll] = React.useState(false);
  const [pushStatus, setPushStatus] =
    React.useState<PushSupportState>("default");
  const [enablingPush, setEnablingPush] = React.useState(false);
  const [liveToast, setLiveToast] = React.useState<NotificationRow | null>(
    null
  );
  const containerRef = React.useRef<HTMLDivElement>(null);
  const liveTimerRef = React.useRef<number | null>(null);

  const fetchNotifications = React.useCallback(async () => {
    if (!userId) {
      return;
    }
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("notifications")
        .select(
          "id, user_id, goal_id, type, title, body, link, is_read, created_at"
        )
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(20);

      if (!error && data) {
        setItems(data as NotificationRow[]);
      }
    } catch {
      // Im lặng nếu lỗi mạng tạm thời
    } finally {
      setLoading(false);
    }
  }, [userId]);

  React.useEffect(() => {
    if (!userId) {
      return;
    }
    let cancelled = false;
    const supabase = createClient();

    const load = async () => {
      try {
        const [{ data, error }, currentPush] = await Promise.all([
          supabase
            .from("notifications")
            .select(
              "id, user_id, goal_id, type, title, body, link, is_read, created_at"
            )
            .eq("user_id", userId)
            .order("created_at", { ascending: false })
            .limit(20),
          getCurrentPushStatus(),
        ]);

        if (!cancelled) {
          if (!error && data) {
            setItems(data as NotificationRow[]);
          }
          setPushStatus(currentPush);
        }
      } catch {
        // Bỏ qua lỗi kết nối nhẹ
      }
    };
    void load();

    // Lắng nghe Supabase Realtime để nhảy chuông tức thì không cần F5
    const channel = supabase
      .channel(`notifications-user-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const incoming = payload.new as NotificationRow | undefined;
          if (!incoming || !incoming.id) {
            return;
          }
          setItems((prev) => {
            if (prev.some((row) => row.id === incoming.id)) {
              return prev;
            }
            return [incoming, ...prev].slice(0, 20);
          });
          setLiveToast(incoming);
          if (liveTimerRef.current) {
            window.clearTimeout(liveTimerRef.current);
          }
          liveTimerRef.current = window.setTimeout(() => {
            setLiveToast(null);
          }, 4000);
        }
      )
      .subscribe();

    const handlePushSync = () => {
      void getCurrentPushStatus().then((next) => {
        if (!cancelled) {
          setPushStatus(next);
        }
      });
    };
    window.addEventListener("conest-push-status-change", handlePushSync);

    return () => {
      cancelled = true;
      if (liveTimerRef.current) {
        window.clearTimeout(liveTimerRef.current);
      }
      window.removeEventListener("conest-push-status-change", handlePushSync);
      void supabase.removeChannel(channel);
    };
  }, [userId]);

  React.useEffect(() => {
    if (!open) {
      return;
    }
    const handleOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  if (!userId) {
    return null;
  }

  const unreadCount = items.filter((item) => !item.is_read).length;

  const handleToggleOpen = () => {
    const next = !open;
    setOpen(next);
    if (next) {
      setLoading(true);
      void fetchNotifications();
    }
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0 || markingAll) {
      return;
    }
    setMarkingAll(true);
    setItems((prev) => prev.map((item) => ({ ...item, is_read: true })));
    await markNotificationsReadAction({});
    setMarkingAll(false);
  };

  const handleClickItem = async (item: NotificationRow) => {
    setOpen(false);
    setLiveToast(null);
    if (!item.is_read) {
      setItems((prev) =>
        prev.map((row) =>
          row.id === item.id ? { ...row, is_read: true } : row
        )
      );
      void markNotificationsReadAction({ notificationId: item.id });
    }
    router.push(sanitizeInternalLink(item.link, "/dashboard"));
  };

  const needsIosInstallForPush =
    pwa.ready && pwa.platform === "ios" && !pwa.isStandalone;
  const showEnablePushStrip =
    pushStatus !== "subscribed" &&
    pushStatus !== "missing-key" &&
    (needsIosInstallForPush || pushStatus === "default");

  const handleQuickEnablePush = async () => {
    if (needsIosInstallForPush) {
      setOpen(false);
      openInstallGuide();
      return;
    }
    setEnablingPush(true);
    const result = await subscribeCurrentDevicePush();
    setEnablingPush(false);
    setPushStatus(result.status);
    if (result.ok) {
      toast.success(result.message);
    } else {
      toast.error(result.message);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggleOpen}
        aria-label={
          unreadCount > 0
            ? `Thông báo (${unreadCount} chưa đọc)`
            : "Thông báo"
        }
        aria-expanded={open}
        className={cn(
          "relative inline-flex size-10 sm:size-9 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-foreground transition-colors hover:bg-muted",
          open && "border-primary/40 bg-muted text-primary"
        )}
      >
        <Bell className="size-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex min-w-[18px] h-[18px] items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-primary-foreground tabular-nums">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Danh sách thông báo"
          className="fixed sm:absolute right-3 sm:right-0 top-[68px] sm:top-11 z-50 w-[calc(100vw-24px)] sm:w-88 max-w-sm rounded-2xl border border-border bg-card shadow-[0_12px_36px_-12px_rgba(22,22,20,0.18)] overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2 border-b border-border/80 px-4 py-3">
            <h2 className="font-display text-sm font-semibold text-foreground">
              Thông báo{" "}
              {unreadCount > 0 && (
                <span className="font-sans text-xs font-semibold text-primary">
                  ({unreadCount} mới)
                </span>
              )}
            </h2>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                disabled={markingAll}
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline disabled:opacity-60"
              >
                <CheckCheck className="size-3.5" />
                Đánh dấu đã đọc tất cả
              </button>
            )}
          </div>

          <div className="max-h-[60vh] overflow-y-auto divide-y divide-border/60">
            {showEnablePushStrip && (
              <div className="p-2.5 bg-muted/60">
                <button
                  type="button"
                  disabled={enablingPush}
                  onClick={handleQuickEnablePush}
                  className="w-full flex items-center justify-between gap-2 rounded-xl border border-border border-l-2 border-l-accent-gold bg-card px-3 py-2 text-left text-xs font-semibold text-foreground hover:bg-muted/50 transition-colors"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    {enablingPush ? (
                      <Loader2 className="size-3.5 animate-spin text-primary shrink-0" />
                    ) : (
                      <BellRing className="size-3.5 text-primary shrink-0" />
                    )}
                    <span className="truncate">
                      Bật thông báo ra màn hình điện thoại
                    </span>
                  </span>
                  <span className="text-[11px] font-bold text-primary shrink-0">
                    {needsIosInstallForPush ? "Xem cách" : "Bật"}
                  </span>
                </button>
              </div>
            )}

            {loading && items.length === 0 ? (
              <div className="flex items-center justify-center gap-2 py-8 text-xs text-muted-foreground">
                <Loader2 className="size-4 animate-spin text-primary" />
                Đang tải thông báo...
              </div>
            ) : items.length === 0 ? (
              <p className="py-10 px-4 text-center text-sm text-muted-foreground">
                Chưa có thông báo mới nào.
              </p>
            ) : (
              items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleClickItem(item)}
                  className={cn(
                    "w-full text-left px-4 py-3 transition-colors hover:bg-muted/60 flex items-start gap-2.5",
                    !item.is_read && "bg-muted/45"
                  )}
                >
                  {item.type === "REMINDER" ? (
                    <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-muted text-primary border border-border">
                      <CalendarClock className="size-3.5" />
                    </span>
                  ) : item.type === "SYSTEM" ? (
                    <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-accent-gold/12 text-[#8A6325] dark:text-accent-gold border border-accent-gold/40">
                      <Megaphone className="size-3.5" />
                    </span>
                  ) : (
                    <span
                      className={cn(
                        "mt-1.5 size-2 shrink-0 rounded-full",
                        item.is_read ? "bg-transparent" : "bg-accent-gold"
                      )}
                      aria-hidden="true"
                    />
                  )}
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p
                      className={cn(
                        "text-sm leading-snug text-foreground",
                        item.is_read ? "font-medium" : "font-bold"
                      )}
                    >
                      {item.title}
                    </p>
                    {item.body && (
                      <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">
                        {item.body}
                      </p>
                    )}
                    <p className="text-[11px] text-muted-foreground/80 pt-0.5">
                      {formatRelativeTimeVN(item.created_at)}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}

      {/* Banner thông báo tức thì Realtime (4 giây) */}
      {liveToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-[72px] inset-x-3 sm:left-auto sm:right-5 sm:max-w-sm z-[90] animate-in fade-in slide-in-from-top-2 duration-200"
        >
          <div className="relative overflow-hidden rounded-2xl border border-border bg-card/95 backdrop-blur-md shadow-[0_12px_32px_-12px_rgba(22,22,20,0.18)] p-3.5 pl-4 flex items-start gap-3">
            <span
              aria-hidden="true"
              className="absolute inset-y-0 left-0 w-[2px] bg-accent-gold"
            />
            <span
              className={cn(
                "flex size-9 shrink-0 items-center justify-center rounded-xl mt-0.5 border border-border bg-muted",
                liveToast.type === "SYSTEM"
                  ? "text-accent-gold"
                  : "text-primary"
              )}
            >
              {liveToast.type === "REMINDER" ? (
                <CalendarClock className="size-4" />
              ) : liveToast.type === "SYSTEM" ? (
                <Megaphone className="size-4" />
              ) : (
                <BellRing className="size-4" />
              )}
            </span>
            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-sm font-bold text-foreground leading-snug">
                {liveToast.title}
              </p>
              {liveToast.body && (
                <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">
                  {liveToast.body}
                </p>
              )}
              <button
                type="button"
                onClick={() => handleClickItem(liveToast)}
                className="text-xs font-bold text-primary hover:underline pt-0.5"
              >
                Xem ngay
              </button>
            </div>
            <button
              type="button"
              aria-label="Đóng thông báo"
              onClick={() => setLiveToast(null)}
              className="text-muted-foreground hover:text-foreground p-0.5"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
