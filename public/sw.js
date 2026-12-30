/* CoNest Web Push Service Worker (thuần JS, không cần build) */

const DEFAULT_ICON = "/icons/icon-192.png";
const DEFAULT_URL = "/dashboard";

function sanitizeInternalUrl(rawUrl) {
  if (typeof rawUrl !== "string") {
    return DEFAULT_URL;
  }
  const trimmed = rawUrl.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return DEFAULT_URL;
  }
  return trimmed;
}

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json() || {};
    } catch {
      payload = { body: event.data.text() };
    }
  }

  const title =
    typeof payload.title === "string" && payload.title.trim()
      ? payload.title.trim()
      : "CoNest";
  const body =
    typeof payload.body === "string" ? payload.body.trim() : "";
  const url = sanitizeInternalUrl(payload.url || payload.link);
  const tag =
    typeof payload.tag === "string" && payload.tag.trim()
      ? payload.tag.trim()
      : "conest-notification";

  const options = {
    body,
    icon: DEFAULT_ICON,
    badge: DEFAULT_ICON,
    tag,
    data: { url },
  };

  const updateBadge = async () => {
    try {
      if (
        self.navigator &&
        typeof self.navigator.setAppBadge === "function" &&
        typeof payload.unreadCount === "number" &&
        Number.isFinite(payload.unreadCount)
      ) {
        if (payload.unreadCount > 0) {
          await self.navigator.setAppBadge(Math.floor(payload.unreadCount));
        } else if (typeof self.navigator.clearAppBadge === "function") {
          await self.navigator.clearAppBadge();
        }
      }
    } catch {
      // Bỏ qua nếu thiết bị không hỗ trợ App Badge API
    }
  };

  event.waitUntil(
    Promise.all([
      self.registration.showNotification(title, options),
      updateBadge(),
    ])
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const rawUrl = event.notification && event.notification.data && event.notification.data.url;
  const targetPath = sanitizeInternalUrl(rawUrl);
  const targetUrl = new URL(targetPath, self.location.origin).href;

  event.waitUntil(
    (async () => {
      const windowClients = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });

      for (const client of windowClients) {
        if (
          client.url &&
          client.url.startsWith(self.location.origin) &&
          "focus" in client
        ) {
          await client.focus();
          if ("navigate" in client && client.url !== targetUrl) {
            try {
              await client.navigate(targetUrl);
            } catch {
              // Một số trình duyệt mobile không cho navigate trực tiếp
            }
          }
          return;
        }
      }

      if (self.clients.openWindow) {
        await self.clients.openWindow(targetUrl);
      }
    })()
  );
});
