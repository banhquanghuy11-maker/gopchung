import * as webpush from "web-push";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { sanitizeInternalLink } from "@/lib/pushSecurity";

export interface PushNotificationPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  unreadCount?: number;
}

export interface SendPushResult {
  sent: number;
  removed: number;
}

let vapidConfigured = false;
let vapidWarningLogged = false;

function ensureVapidConfigured(): boolean {
  if (vapidConfigured) {
    return true;
  }

  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  const subject =
    process.env.VAPID_SUBJECT?.trim() || "mailto:admin@conest.app";

  if (!publicKey || !privateKey) {
    if (!vapidWarningLogged) {
      vapidWarningLogged = true;
      console.warn(
        "[CoNest WebPush] Chưa cấu hình NEXT_PUBLIC_VAPID_PUBLIC_KEY hoặc VAPID_PRIVATE_KEY — tạm bỏ qua gửi Web Push."
      );
    }
    return false;
  }

  try {
    webpush.setVapidDetails(subject, publicKey, privateKey);
    vapidConfigured = true;
    return true;
  } catch (err) {
    if (!vapidWarningLogged) {
      vapidWarningLogged = true;
      console.warn("[CoNest WebPush] Cấu hình VAPID không hợp lệ:", err);
    }
    return false;
  }
}

interface PushSubscriptionRow {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

/**
 * Gửi Web Push song song tới toàn bộ thiết bị đã đăng ký của danh sách userIds.
 * Tự động xóa các dòng subscription trả về HTTP 404 hoặc 410 (đã gỡ app / hết hạn).
 */
export async function sendPushToUsers(
  userIds: string[],
  payload: PushNotificationPayload
): Promise<SendPushResult> {
  const uniqueIds = Array.from(
    new Set(userIds.map((id) => id.trim()).filter(Boolean))
  );
  if (uniqueIds.length === 0) {
    return { sent: 0, removed: 0 };
  }

  if (!ensureVapidConfigured()) {
    return { sent: 0, removed: 0 };
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    console.warn(
      "[CoNest WebPush] Thiếu SUPABASE_SECRET_KEY / SUPABASE_SERVICE_ROLE_KEY — tạm bỏ qua gửi Web Push."
    );
    return { sent: 0, removed: 0 };
  }

  const { data: rows, error } = await admin
    .from("push_subscriptions")
    .select("id, user_id, endpoint, p256dh, auth")
    .in("user_id", uniqueIds);

  if (error || !rows || rows.length === 0) {
    return { sent: 0, removed: 0 };
  }

  const safePayload = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: sanitizeInternalLink(payload.url, "/dashboard"),
    tag: payload.tag || "conest-notification",
    ...(typeof payload.unreadCount === "number"
      ? { unreadCount: payload.unreadCount }
      : {}),
  });

  const subscriptions = rows as PushSubscriptionRow[];
  const expiredIds: string[] = [];
  let sent = 0;

  const results = await Promise.allSettled(
    subscriptions.map((sub) =>
      webpush.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: {
            p256dh: sub.p256dh,
            auth: sub.auth,
          },
        },
        safePayload,
        { TTL: 60 * 60 * 24 }
      )
    )
  );

  results.forEach((outcome, index) => {
    if (outcome.status === "fulfilled") {
      sent += 1;
      return;
    }
    const reason = outcome.reason as { statusCode?: number } | undefined;
    if (reason && (reason.statusCode === 404 || reason.statusCode === 410)) {
      expiredIds.push(subscriptions[index].id);
    }
  });

  let removed = 0;
  if (expiredIds.length > 0) {
    const { error: deleteError } = await admin
      .from("push_subscriptions")
      .delete()
      .in("id", expiredIds);
    if (!deleteError) {
      removed = expiredIds.length;
    }
  }

  return { sent, removed };
}
