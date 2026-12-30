"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck, Loader2 } from "lucide-react";
import { markNotificationsReadAction } from "@/app/goals/actions";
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
  const [open, setOpen] = React.useState(false);
  const [items, setItems] = React.useState<NotificationRow[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [markingAll, setMarkingAll] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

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
    const load = async () => {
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

        if (!cancelled && !error && data) {
          setItems(data as NotificationRow[]);
        }
      } catch {
        // Bỏ qua lỗi kết nối nhẹ
      }
    };
    void load();
    return () => {
      cancelled = true;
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
    if (!item.is_read) {
      setItems((prev) =>
        prev.map((row) =>
          row.id === item.id ? { ...row, is_read: true } : row
        )
      );
      void markNotificationsReadAction({ notificationId: item.id });
    }
    router.push(item.link || "/dashboard");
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
          "relative inline-flex size-8 sm:size-9 shrink-0 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:bg-muted/80",
          open && "border-primary/40 bg-primary/10 text-primary"
        )}
      >
        <Bell className="size-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex min-w-[18px] h-[18px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white shadow-xs tabular-nums">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Danh sách thông báo"
          className="fixed sm:absolute right-3 sm:right-0 top-[68px] sm:top-11 z-50 w-[calc(100vw-24px)] sm:w-88 max-w-sm rounded-2xl border border-border bg-card shadow-xl overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2 border-b border-border/80 px-4 py-3">
            <h2 className="text-sm font-bold text-foreground">
              Thông báo{" "}
              {unreadCount > 0 && (
                <span className="text-xs font-semibold text-primary">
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
                    !item.is_read && "bg-emerald-50/50 dark:bg-emerald-950/40"
                  )}
                >
                  <span
                    className={cn(
                      "mt-1.5 size-2 shrink-0 rounded-full",
                      item.is_read ? "bg-transparent" : "bg-primary"
                    )}
                    aria-hidden="true"
                  />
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
    </div>
  );
}
