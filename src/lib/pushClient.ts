"use client";

export type PushSupportState =
  | "unsupported"
  | "missing-key"
  | "denied"
  | "subscribed"
  | "default";

export function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isPushSupportedInBrowser(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  return (
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export function getVapidPublicKey(): string | null {
  const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  return key && key.length > 10 ? key : null;
}

export async function getCurrentPushStatus(): Promise<PushSupportState> {
  if (!isPushSupportedInBrowser()) {
    return "unsupported";
  }
  if (!getVapidPublicKey()) {
    return "missing-key";
  }
  if (Notification.permission === "denied") {
    return "denied";
  }
  try {
    const registration = await navigator.serviceWorker.getRegistration("/sw.js");
    if (!registration) {
      return "default";
    }
    const existing = await registration.pushManager.getSubscription();
    return existing ? "subscribed" : "default";
  } catch {
    return "default";
  }
}

/**
 * CHỈ được gọi trực tiếp trong event handler khi người dùng bấm nút bật thông báo.
 */
export async function subscribeCurrentDevicePush(): Promise<{
  ok: boolean;
  status: PushSupportState;
  message: string;
}> {
  if (!isPushSupportedInBrowser()) {
    return {
      ok: false,
      status: "unsupported",
      message: "Trình duyệt hiện tại chưa hỗ trợ thông báo đẩy.",
    };
  }

  const vapidPublicKey = getVapidPublicKey();
  if (!vapidPublicKey) {
    return {
      ok: false,
      status: "missing-key",
      message: "Chưa cấu hình khóa VAPID công khai trên máy chủ.",
    };
  }

  try {
    const permission = await Notification.requestPermission();
    if (permission === "denied") {
      return {
        ok: false,
        status: "denied",
        message:
          "Bạn đã chặn quyền thông báo. Vui lòng mở lại trong Cài đặt trình duyệt.",
      };
    }
    if (permission !== "granted") {
      return {
        ok: false,
        status: "default",
        message: "Chưa cấp quyền nhận thông báo.",
      };
    }

    const registration = await navigator.serviceWorker.register("/sw.js", {
      scope: "/",
    });
    await navigator.serviceWorker.ready;

    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
      });
    }

    const json = subscription.toJSON();
    const res = await fetch("/api/push/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        endpoint: json.endpoint,
        keys: json.keys,
        userAgent: navigator.userAgent,
      }),
    });

    if (!res.ok) {
      const errBody = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      return {
        ok: false,
        status: "default",
        message:
          errBody?.error || "Chưa lưu được đăng ký thông báo lên máy chủ.",
      };
    }

    window.dispatchEvent(new Event("conest-push-status-change"));
    return {
      ok: true,
      status: "subscribed",
      message: "Đã bật thông báo đẩy trên thiết bị này!",
    };
  } catch (err) {
    return {
      ok: false,
      status: "default",
      message:
        err instanceof Error
          ? err.message
          : "Không thể kích hoạt thông báo đẩy lúc này.",
    };
  }
}

export async function unsubscribeCurrentDevicePush(): Promise<boolean> {
  if (!isPushSupportedInBrowser()) {
    return true;
  }
  try {
    const registration = await navigator.serviceWorker.getRegistration("/sw.js");
    if (!registration) {
      return true;
    }
    const subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      return true;
    }
    const endpoint = subscription.endpoint;

    await Promise.allSettled([
      fetch("/api/push/subscribe", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint }),
      }),
      subscription.unsubscribe(),
    ]);

    window.dispatchEvent(new Event("conest-push-status-change"));
    return true;
  } catch {
    return false;
  }
}

export async function sendTestPushToSelf(): Promise<{
  ok: boolean;
  message: string;
}> {
  try {
    const res = await fetch("/api/push/test", { method: "POST" });
    const data = (await res.json().catch(() => null)) as {
      sent?: number;
      error?: string;
    } | null;

    if (!res.ok) {
      return {
        ok: false,
        message: data?.error || "Không gửi được thông báo thử.",
      };
    }

    if ((data?.sent ?? 0) === 0) {
      return {
        ok: false,
        message:
          "Chưa tìm thấy thiết bị đang bật thông báo. Hãy bật công tắc trước nhé.",
      };
    }

    return {
      ok: true,
      message: "Đã gửi thông báo thử! Kiểm tra màn hình điện thoại nhé.",
    };
  } catch {
    return {
      ok: false,
      message: "Lỗi kết nối khi gửi thông báo thử.",
    };
  }
}
